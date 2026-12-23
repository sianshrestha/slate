/**
 * Decides whether a stored forecast is good enough or a new one is needed.
 *
 * @packageDocumentation
 */
import { addDays, hourlyForecastSchema } from '@slate/shared';
import type { Logger } from 'pino';
import type { Forecast } from '../domain/conditions.js';
import type { ForecastSource } from '../integrations/openMeteo/forecast.js';
import type { WeatherCacheRepository } from '../repositories/weatherCacheRepository.js';

/** Forecast operations. */
export interface ForecastService {
  /** Returns the forecast for a date and place. Never throws because of the weather service. */
  get: (date: string, place: { latitude: number; longitude: number }) => Promise<Forecast>;
}

const FRESH_MS = 60 * 60 * 1000;
/** Pause after a failure, so that planning stays quick while the weather service hangs. */
const RETRY_MS = 60 * 1000;
const MAX_FAILURES = 500;
/** Last date that can be requested, counted from today. */
const LAST_REQUEST_DAY = 15;
/** Last date with useful data: the final day of the forecast is nearly empty. */
const LAST_FORECAST_DAY = 14;

/**
 * Creates the forecast service.
 *
 * @param source - Loads new forecasts.
 * @param cache - Stored forecasts.
 * @param clock - Returns the current time.
 * @param logger - Receives the reason when a forecast cannot be loaded.
 * @returns The service.
 */
export function createForecastService(
  source: ForecastSource,
  cache: WeatherCacheRepository,
  clock: () => Date,
  logger: Logger,
): ForecastService {
  /** When loading last failed, by place and date. */
  const failures = new Map<string, number>();

  return {
    async get(date, place) {
      const now = clock();
      const today = now.toISOString().slice(0, 10);
      if (date > addDays(today, LAST_FORECAST_DAY)) {
        const availableFrom = addDays(date, -LAST_FORECAST_DAY);
        return { status: 'not_yet_available', fetchedAt: null, availableFrom, hours: [] };
      }

      // Two decimals are about a kilometre, finer than the forecast itself.
      const key = { latitude: round(place.latitude), longitude: round(place.longitude), date };
      const row = await cache.find(key);
      const hours = hourlyForecastSchema.array().safeParse(row?.payload);
      const stored = row && hours.success ? { fetchedAt: row.fetchedAt, hours: hours.data } : null;
      if (stored && now.getTime() - stored.fetchedAt.getTime() < FRESH_MS) {
        return { status: 'fresh', availableFrom: null, ...stored };
      }

      const failureKey = `${key.latitude} ${key.longitude} ${date}`;
      const failedAt = failures.get(failureKey);
      if (failedAt === undefined || now.getTime() - failedAt >= RETRY_MS) {
        try {
          // From the day before to two days after: covers the date in every timezone and a night
          // shoot into the next morning.
          const to = [addDays(date, 2), addDays(today, LAST_REQUEST_DAY)].sort()[0]!;
          const loaded = await source.load({ ...key, from: addDays(date, -1), to });
          await cache.save(key, loaded, now);
          failures.delete(failureKey);
          return { status: 'fresh', fetchedAt: now, availableFrom: null, hours: loaded };
        } catch (error: unknown) {
          logger.warn({ err: error }, 'Forecast could not be loaded');
          if (failures.size >= MAX_FAILURES) failures.clear();
          failures.set(failureKey, now.getTime());
        }
      }
      if (stored) return { status: 'stale', availableFrom: null, ...stored };
      return { status: 'unavailable', fetchedAt: null, availableFrom: null, hours: [] };
    },
  };
}

/**
 * Rounds a coordinate to two decimals.
 *
 * @param degrees - The coordinate.
 * @returns The rounded coordinate.
 */
function round(degrees: number): number {
  return Math.round(degrees * 100) / 100;
}

/**
 * Database access for stored forecasts.
 *
 * @packageDocumentation
 */
import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { weatherCache } from '../db/schema.js';

/** Identifies a stored forecast. */
export interface WeatherKey {
  /** Latitude, rounded to two decimals. */
  latitude: number;
  /** Longitude, rounded to two decimals. */
  longitude: number;
  /** Shoot date, `YYYY-MM-DD`. */
  date: string;
}

/** Reads and writes stored forecasts. */
export interface WeatherCacheRepository {
  /** Finds a stored forecast. The payload still needs to be validated. */
  find: (key: WeatherKey) => Promise<{ payload: unknown; fetchedAt: Date } | undefined>;
  /** Stores a forecast in place of an older one. */
  save: (key: WeatherKey, payload: unknown, fetchedAt: Date) => Promise<void>;
}

/**
 * Creates the repository of stored forecasts.
 *
 * @param db - Database to use.
 * @returns The repository.
 */
export function createWeatherCacheRepository(db: Database): WeatherCacheRepository {
  return {
    async find({ latitude, longitude, date }) {
      const [row] = await db
        .select({ payload: weatherCache.payload, fetchedAt: weatherCache.fetchedAt })
        .from(weatherCache)
        .where(
          and(
            eq(weatherCache.latKey, latitude),
            eq(weatherCache.lonKey, longitude),
            eq(weatherCache.date, date),
          ),
        );
      return row;
    },
    async save({ latitude, longitude, date }, payload, fetchedAt) {
      await db
        .insert(weatherCache)
        .values({ latKey: latitude, lonKey: longitude, date, payload, fetchedAt })
        .onConflictDoUpdate({
          target: [weatherCache.latKey, weatherCache.lonKey, weatherCache.date],
          set: { payload, fetchedAt },
        });
    },
  };
}

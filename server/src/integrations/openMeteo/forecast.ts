/**
 * Hourly forecast from Open-Meteo.
 *
 * @packageDocumentation
 */
import type { HourlyForecast } from '@slate/shared';
import { z } from 'zod';
import { requestJson } from './request.js';

/** What to load. */
export interface ForecastRequest {
  /** Latitude in degrees. */
  latitude: number;
  /** Longitude in degrees. */
  longitude: number;
  /** First UTC date, `YYYY-MM-DD`. */
  from: string;
  /** Last UTC date, `YYYY-MM-DD`. */
  to: string;
}

/** Loads forecasts. */
export interface ForecastSource {
  /** Returns the hours in ascending order; rejects if the service cannot be reached. */
  load: (request: ForecastRequest) => Promise<HourlyForecast[]>;
}

const values = z.array(z.number().nullable());

const responseSchema = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: values,
    precipitation_probability: values,
    precipitation: values,
    cloud_cover: values,
    wind_speed_10m: values,
    wind_gusts_10m: values,
  }),
});

/**
 * Creates the forecast source.
 *
 * @param baseUrl - Address of the forecast API.
 * @param fetchFn - `fetch`, or a replacement in tests.
 * @returns The source.
 */
export function createForecastSource(
  baseUrl: string,
  fetchFn: typeof fetch = fetch,
): ForecastSource {
  return {
    async load({ latitude, longitude, from, to }) {
      const url = new URL('/v1/forecast', baseUrl);
      url.search = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        start_date: from,
        end_date: to,
        timezone: 'UTC',
        wind_speed_unit: 'kmh',
        hourly: Object.keys(responseSchema.shape.hourly.shape)
          .filter((name) => name !== 'time')
          .join(','),
      }).toString();
      return toHours(responseSchema.parse(await requestJson(url, fetchFn)));
    },
  };
}

/**
 * Converts an answer to Slate's format.
 *
 * Temperature, clouds and wind are measured at the given time, but rain and gusts describe the hour
 * BEFORE it. They are therefore taken from the following entry, so that every value belongs to the
 * hour that begins at `start`. Hours without data, as at the end of the forecast, are left out.
 *
 * @param response - The validated answer.
 * @returns The hours.
 */
function toHours(response: z.infer<typeof responseSchema>): HourlyForecast[] {
  const { hourly } = response;
  return hourly.time.flatMap((time, index) => {
    const temperatureC = hourly.temperature_2m[index];
    const cloudCover = hourly.cloud_cover[index];
    const windKmh = hourly.wind_speed_10m[index];
    const precipitationMm = hourly.precipitation[index + 1];
    const gustsKmh = hourly.wind_gusts_10m[index + 1];
    if (
      typeof temperatureC !== 'number' ||
      typeof cloudCover !== 'number' ||
      typeof windKmh !== 'number' ||
      typeof precipitationMm !== 'number' ||
      typeof gustsKmh !== 'number'
    ) {
      return [];
    }
    return {
      start: new Date(`${time}Z`).toISOString(),
      temperatureC,
      rainProbability: hourly.precipitation_probability[index + 1] ?? null,
      precipitationMm,
      cloudCover,
      windKmh,
      gustsKmh,
    };
  });
}

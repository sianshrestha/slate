/**
 * Place search on the Open-Meteo geocoding API.
 *
 * @packageDocumentation
 */
import type { Place } from '@slate/shared';
import { z } from 'zod';
import { requestJson } from './request.js';

/** Finds places by name. */
export interface PlaceSearch {
  /** Returns the best matches first; rejects if the service cannot be reached. */
  search: (query: string) => Promise<Place[]>;
}

/** Geocoding has its own host, separate from the forecast API. */
const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const MAX_RESULTS = 8;
const FRESH_MS = 60 * 60 * 1000;
const MAX_CACHED_QUERIES = 500;

/** `results` is missing, not empty, when nothing was found. */
const responseSchema = z.object({ results: z.array(z.unknown()).default([]) });

const resultSchema = z.object({
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  admin1: z.string().optional(),
  country: z.string().optional(),
  country_code: z.string().optional(),
});

/**
 * Creates the place search. Results are kept in memory for 60 minutes; if the service fails later,
 * an older result is still used, because places do not move.
 *
 * @param clock - Returns the current time.
 * @param fetchFn - `fetch`, or a replacement in tests.
 * @returns The search.
 */
export function createPlaceSearch(clock: () => Date, fetchFn: typeof fetch = fetch): PlaceSearch {
  const cache = new Map<string, { places: Place[]; fetchedAt: number }>();

  return {
    async search(query) {
      const key = query.toLowerCase();
      const now = clock().getTime();
      const cached = cache.get(key);
      if (cached && now - cached.fetchedAt < FRESH_MS) return cached.places;

      try {
        const places = await requestPlaces(query, fetchFn);
        cache.delete(key);
        cache.set(key, { places, fetchedAt: now });
        // A Map keeps insertion order, so the first key is the oldest entry.
        const [oldest] = cache.keys();
        if (cache.size > MAX_CACHED_QUERIES && oldest !== undefined) cache.delete(oldest);
        return places;
      } catch (error: unknown) {
        if (cached) return cached.places;
        throw error;
      }
    },
  };
}

/**
 * Asks Open-Meteo and converts the answer to Slate's format. Entries without the fields Slate
 * needs, such as a timezone, are left out.
 *
 * @param query - What the user typed.
 * @param fetchFn - `fetch`, or a replacement in tests.
 * @returns The places found.
 */
async function requestPlaces(query: string, fetchFn: typeof fetch): Promise<Place[]> {
  const url = new URL(SEARCH_URL);
  url.search = new URLSearchParams({
    name: query,
    count: String(MAX_RESULTS),
    language: 'en',
    format: 'json',
  }).toString();

  const { results } = responseSchema.parse(await requestJson(url, fetchFn));
  return results.flatMap((entry) => {
    const { success, data } = resultSchema.safeParse(entry);
    if (!success) return [];
    return {
      name: data.name,
      region: data.admin1 ?? null,
      country: data.country ?? null,
      countryCode: data.country_code ?? null,
      latitude: data.latitude,
      longitude: data.longitude,
      timezone: data.timezone,
    };
  });
}

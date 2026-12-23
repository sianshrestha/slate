/**
 * Contracts of the place search.
 *
 * @packageDocumentation
 */
import { z } from 'zod';

/** Query of `GET /api/places`. */
export const placeQuerySchema = z.object({
  /** What the user typed. Composed and decomposed umlauts are treated alike. */
  q: z
    .string('Enter a place.')
    .trim()
    .normalize()
    .min(2, 'Enter at least 2 characters.')
    .max(100, 'Use at most 100 characters.'),
});

/** A place found by the search. */
export const placeSchema = z.object({
  name: z.string(),
  /** State or province, e.g. "North Rhine-Westphalia". */
  region: z.string().nullable(),
  country: z.string().nullable(),
  /** Two-letter country code, e.g. "DE". */
  countryCode: z.string().nullable(),
  latitude: z.number(),
  longitude: z.number(),
  /** IANA timezone, e.g. "Europe/Berlin". */
  timezone: z.string(),
});

/** A place found by the search. */
export type Place = z.infer<typeof placeSchema>;

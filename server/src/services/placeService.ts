/**
 * Place search for choosing a shoot day's weather point.
 *
 * @packageDocumentation
 */
import type { Place } from '@slate/shared';
import type { Logger } from 'pino';
import { ServiceUnavailableError } from '../errors.js';
import type { PlaceSearch } from '../integrations/openMeteo/places.js';

/** Place operations. */
export interface PlaceService {
  /** Finds places by name; throws {@link ServiceUnavailableError} if the search is down. */
  search: (query: string) => Promise<Place[]>;
}

/**
 * Creates the place service.
 *
 * @param places - The place search.
 * @param logger - Receives the reason when the search fails.
 * @returns The service.
 */
export function createPlaceService(places: PlaceSearch, logger: Logger): PlaceService {
  return {
    async search(query) {
      try {
        return await places.search(query);
      } catch (error: unknown) {
        logger.warn({ err: error }, 'Place search failed');
        throw new ServiceUnavailableError(
          'The place search is not available right now. Please try again.',
        );
      }
    },
  };
}

/**
 * HTTP side of the place search.
 *
 * @packageDocumentation
 */
import { placeQuerySchema, type Place } from '@slate/shared';
import type { Request, Response } from 'express';
import { parseInput } from '../middleware/validateBody.js';
import type { PlaceService } from '../services/placeService.js';

/** Handlers of the place search. */
export interface PlaceController {
  /** `GET /places?q=` */
  search: (req: Request, res: Response<Place[]>) => Promise<void>;
}

/**
 * Creates the place controller.
 *
 * @param places - Place service.
 * @returns The request handlers.
 */
export function createPlaceController(places: PlaceService): PlaceController {
  return {
    async search(req, res) {
      const { q } = parseInput(placeQuerySchema, req.query);
      res.json(await places.search(q));
    },
  };
}

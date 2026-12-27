/**
 * HTTP side of the conditions check.
 *
 * @packageDocumentation
 */
import type { DayConditions } from '@slate/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/requireAuth.js';
import type { ConditionsService } from '../services/conditionsService.js';
import { idParam } from './http.js';

/** Handlers of the conditions check. */
export interface ConditionsController {
  /** `GET /days/:dayId/conditions` */
  get: (req: Request, res: Response<DayConditions>) => Promise<void>;
}

/**
 * Creates the conditions controller.
 *
 * @param conditions - Conditions service.
 * @returns The request handlers.
 */
export function createConditionsController(conditions: ConditionsService): ConditionsController {
  return {
    async get(req, res) {
      res.json(await conditions.get(currentUserId(req), idParam(req, 'dayId')));
    },
  };
}

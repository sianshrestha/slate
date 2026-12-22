/**
 * HTTP side of the shot endpoints.
 *
 * @packageDocumentation
 */
import type { CreateShotInput, Shot, UpdateShotInput } from '@slate/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/requireAuth.js';
import type { ShotService } from '../services/shotService.js';
import { idParam, type BodyRequest } from './http.js';

/** Handlers of the shot endpoints. */
export interface ShotController {
  /** `POST /scenes/:sceneId/shots` */
  create: (req: BodyRequest<CreateShotInput>, res: Response<Shot>) => Promise<void>;
  /** `PATCH /shots/:shotId`, also used to tick a shot off on set */
  update: (req: BodyRequest<UpdateShotInput>, res: Response<Shot>) => Promise<void>;
  /** `DELETE /shots/:shotId` */
  remove: (req: Request, res: Response) => Promise<void>;
}

/**
 * Creates the shot controller.
 *
 * @param shots - Shot service.
 * @returns The request handlers.
 */
export function createShotController(shots: ShotService): ShotController {
  return {
    async create(req, res) {
      const shot = await shots.create(currentUserId(req), idParam(req, 'sceneId'), req.body);
      res.status(201).json(shot);
    },
    async update(req, res) {
      res.json(await shots.update(currentUserId(req), idParam(req, 'shotId'), req.body));
    },
    async remove(req, res) {
      await shots.remove(currentUserId(req), idParam(req, 'shotId'));
      res.status(204).end();
    },
  };
}

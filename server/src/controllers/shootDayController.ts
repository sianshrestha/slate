/**
 * HTTP side of the shoot day endpoints.
 *
 * @packageDocumentation
 */
import type {
  CreateShootDayInput,
  DayOrderInput,
  ShootDay,
  ShootDaySummary,
  ShootDayWithShots,
  UpdateShootDayInput,
} from '@slate/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/requireAuth.js';
import type { ShootDayService } from '../services/shootDayService.js';
import { idParam, type BodyRequest } from './http.js';

/** Handlers of the shoot day endpoints. */
export interface ShootDayController {
  /** `GET /projects/:projectId/days` */
  list: (req: Request, res: Response<ShootDaySummary[]>) => Promise<void>;
  /** `POST /projects/:projectId/days` */
  create: (req: BodyRequest<CreateShootDayInput>, res: Response<ShootDay>) => Promise<void>;
  /** `GET /days/:dayId` */
  get: (req: Request, res: Response<ShootDayWithShots>) => Promise<void>;
  /** `PATCH /days/:dayId` */
  update: (req: BodyRequest<UpdateShootDayInput>, res: Response<ShootDay>) => Promise<void>;
  /** `DELETE /days/:dayId` */
  remove: (req: Request, res: Response) => Promise<void>;
  /** `PUT /days/:dayId/shots` */
  setShots: (req: BodyRequest<DayOrderInput>, res: Response<ShootDayWithShots>) => Promise<void>;
}

/**
 * Creates the shoot day controller.
 *
 * @param days - Shoot day service.
 * @returns The request handlers.
 */
export function createShootDayController(days: ShootDayService): ShootDayController {
  return {
    async list(req, res) {
      res.json(await days.list(currentUserId(req), idParam(req, 'projectId')));
    },
    async create(req, res) {
      const day = await days.create(currentUserId(req), idParam(req, 'projectId'), req.body);
      res.status(201).json(day);
    },
    async get(req, res) {
      res.json(await days.get(currentUserId(req), idParam(req, 'dayId')));
    },
    async update(req, res) {
      res.json(await days.update(currentUserId(req), idParam(req, 'dayId'), req.body));
    },
    async remove(req, res) {
      await days.remove(currentUserId(req), idParam(req, 'dayId'));
      res.status(204).end();
    },
    async setShots(req, res) {
      const { shotIds } = req.body;
      res.json(await days.setShots(currentUserId(req), idParam(req, 'dayId'), shotIds));
    },
  };
}

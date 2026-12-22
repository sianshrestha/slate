/**
 * HTTP side of the scene endpoints.
 *
 * @packageDocumentation
 */
import type { CreateSceneInput, Scene, SceneWithShots, UpdateSceneInput } from '@slate/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/requireAuth.js';
import type { SceneService } from '../services/sceneService.js';
import { idParam, type BodyRequest } from './http.js';

/** Handlers of the scene endpoints. */
export interface SceneController {
  /** `GET /projects/:projectId/scenes` */
  list: (req: Request, res: Response<SceneWithShots[]>) => Promise<void>;
  /** `POST /projects/:projectId/scenes` */
  create: (req: BodyRequest<CreateSceneInput>, res: Response<Scene>) => Promise<void>;
  /** `PATCH /scenes/:sceneId` */
  update: (req: BodyRequest<UpdateSceneInput>, res: Response<Scene>) => Promise<void>;
  /** `DELETE /scenes/:sceneId` */
  remove: (req: Request, res: Response) => Promise<void>;
}

/**
 * Creates the scene controller.
 *
 * @param scenes - Scene service.
 * @returns The request handlers.
 */
export function createSceneController(scenes: SceneService): SceneController {
  return {
    async list(req, res) {
      res.json(await scenes.list(currentUserId(req), idParam(req, 'projectId')));
    },
    async create(req, res) {
      const scene = await scenes.create(currentUserId(req), idParam(req, 'projectId'), req.body);
      res.status(201).json(scene);
    },
    async update(req, res) {
      res.json(await scenes.update(currentUserId(req), idParam(req, 'sceneId'), req.body));
    },
    async remove(req, res) {
      await scenes.remove(currentUserId(req), idParam(req, 'sceneId'));
      res.status(204).end();
    },
  };
}

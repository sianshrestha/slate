/**
 * Routes of projects, scenes, shots, shoot days, their conditions and the place search.
 *
 * @packageDocumentation
 */
import {
  createProjectSchema,
  createSceneSchema,
  createShootDaySchema,
  createShotSchema,
  dayOrderSchema,
  updateProjectSchema,
  updateSceneSchema,
  updateShootDaySchema,
  updateShotSchema,
} from '@slate/shared';
import { Router } from 'express';
import type { ConditionsController } from '../controllers/conditionsController.js';
import type { PlaceController } from '../controllers/placeController.js';
import type { ProjectController } from '../controllers/projectController.js';
import type { SceneController } from '../controllers/sceneController.js';
import type { ShootDayController } from '../controllers/shootDayController.js';
import type { ShotController } from '../controllers/shotController.js';
import { validateBody } from '../middleware/validateBody.js';

/** Request handlers of the planner. */
export interface PlannerControllers {
  /** Project handlers. */
  projects: ProjectController;
  /** Scene handlers. */
  scenes: SceneController;
  /** Shot handlers. */
  shots: ShotController;
  /** Shoot day handlers. */
  days: ShootDayController;
  /** Conditions check handlers. */
  conditions: ConditionsController;
  /** Place search handlers. */
  places: PlaceController;
}

/**
 * Creates the router. Items are created and listed under their parent, and changed or deleted
 * under their own ID, so URLs stay short.
 *
 * @param controllers - Request handlers.
 * @returns The router to mount at `/api`, behind the login guard.
 */
export function plannerRoutes(controllers: PlannerControllers): Router {
  const { projects, scenes, shots, days, conditions, places } = controllers;
  const router = Router();

  router.get('/projects', projects.list);
  router.post('/projects', validateBody(createProjectSchema), projects.create);
  router.get('/projects/:projectId', projects.get);
  router.patch('/projects/:projectId', validateBody(updateProjectSchema), projects.update);
  router.delete('/projects/:projectId', projects.remove);

  router.get('/projects/:projectId/scenes', scenes.list);
  router.post('/projects/:projectId/scenes', validateBody(createSceneSchema), scenes.create);
  router.patch('/scenes/:sceneId', validateBody(updateSceneSchema), scenes.update);
  router.delete('/scenes/:sceneId', scenes.remove);

  router.post('/scenes/:sceneId/shots', validateBody(createShotSchema), shots.create);
  router.patch('/shots/:shotId', validateBody(updateShotSchema), shots.update);
  router.delete('/shots/:shotId', shots.remove);

  router.get('/projects/:projectId/days', days.list);
  router.post('/projects/:projectId/days', validateBody(createShootDaySchema), days.create);
  router.get('/days/:dayId', days.get);
  router.patch('/days/:dayId', validateBody(updateShootDaySchema), days.update);
  router.delete('/days/:dayId', days.remove);
  router.put('/days/:dayId/shots', validateBody(dayOrderSchema), days.setShots);

  router.get('/days/:dayId/conditions', conditions.get);

  router.get('/places', places.search);

  return router;
}

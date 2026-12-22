/**
 * Routes of projects, scenes and shots.
 *
 * @packageDocumentation
 */
import {
  createProjectSchema,
  createSceneSchema,
  createShotSchema,
  updateProjectSchema,
  updateSceneSchema,
  updateShotSchema,
} from '@slate/shared';
import { Router } from 'express';
import type { ProjectController } from '../controllers/projectController.js';
import type { SceneController } from '../controllers/sceneController.js';
import type { ShotController } from '../controllers/shotController.js';
import { validateBody } from '../middleware/validateBody.js';

/**
 * Creates the router. Items are created and listed under their parent, and changed or deleted
 * under their own ID, so URLs stay short.
 *
 * @param projects - Project handlers.
 * @param scenes - Scene handlers.
 * @param shots - Shot handlers.
 * @returns The router to mount at `/api`, behind the login guard.
 */
export function plannerRoutes(
  projects: ProjectController,
  scenes: SceneController,
  shots: ShotController,
): Router {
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

  return router;
}

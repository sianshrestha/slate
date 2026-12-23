/**
 * Contracts of the scene endpoints.
 *
 * @packageDocumentation
 */
import { z } from 'zod';
import { SCENE_SETTINGS, TIMES_OF_DAY } from '../enums.js';
import { shotSchema } from './shot.js';
import { optionalText, patchOf, requiredText, slateCode } from './text.js';

const sceneFields = z.object({
  number: slateCode('Enter a scene number.'),
  setting: z.enum(SCENE_SETTINGS),
  timeOfDay: z.enum(TIMES_OF_DAY),
  locationName: requiredText(120, 'Enter a location.'),
  synopsis: optionalText(2000),
});

/** Body of `POST /api/projects/:projectId/scenes`. */
export const createSceneSchema = sceneFields.partial({ synopsis: true });

/** Body of `PATCH /api/scenes/:sceneId`. Fields that are left out keep their value. */
export const updateSceneSchema = patchOf(sceneFields);

/** A scene as the API returns it. */
export const sceneSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  number: z.string(),
  setting: z.enum(SCENE_SETTINGS),
  timeOfDay: z.enum(TIMES_OF_DAY),
  locationName: z.string(),
  synopsis: z.string().nullable(),
});

/** A scene with its shots, as listed by `GET /api/projects/:projectId/scenes`. */
export const sceneWithShotsSchema = sceneSchema.extend({
  /** The shots, ordered by code, each with the shoot day it is scheduled on. */
  shots: z.array(
    shotSchema.extend({
      scheduledOn: z.object({ dayId: z.uuid(), date: z.iso.date() }).nullable(),
    }),
  ),
});

/** Validated data of a new scene. */
export type CreateSceneInput = z.infer<typeof createSceneSchema>;
/** Validated changes to a scene. */
export type UpdateSceneInput = z.infer<typeof updateSceneSchema>;
/** A scene as the API returns it. */
export type Scene = z.infer<typeof sceneSchema>;
/** A scene with its shots. */
export type SceneWithShots = z.infer<typeof sceneWithShotsSchema>;

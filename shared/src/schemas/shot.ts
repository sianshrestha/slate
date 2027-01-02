/**
 * Contracts of the shot endpoints.
 *
 * @packageDocumentation
 */
import { z } from 'zod';
import { CAMERA_MOVEMENTS, SHOT_MINUTES, SHOT_SIZES, SHOT_STATUSES } from '../enums.js';
import { optionalText, patchOf, slateCode } from './text.js';

/** Accepted focal lengths in millimetres, from fisheye to long telephoto. */
export const LENS_MM = { min: 1, max: 2000 } as const;

const minutesMessage = `Enter ${SHOT_MINUTES.min} to ${SHOT_MINUTES.max} minutes.`;
const lensMessage = `Enter ${LENS_MM.min} to ${LENS_MM.max} mm.`;

const shotFields = z.object({
  code: slateCode('Enter a shot code.'),
  size: z.enum(SHOT_SIZES),
  lensMm: z.int(lensMessage).min(LENS_MM.min, lensMessage).max(LENS_MM.max, lensMessage).nullable(),
  movement: z.enum(CAMERA_MOVEMENTS),
  /** Estimated duration in minutes, including the setup. */
  estMinutes: z
    .int(minutesMessage)
    .min(SHOT_MINUTES.min, minutesMessage)
    .max(SHOT_MINUTES.max, minutesMessage),
  notes: optionalText(2000),
  status: z.enum(SHOT_STATUSES),
});

/** Body of `POST /api/scenes/:sceneId/shots`. A new shot is static and planned unless stated. */
export const createShotSchema = shotFields.partial({
  lensMm: true,
  movement: true,
  notes: true,
  status: true,
});

/** Body of `PATCH /api/shots/:shotId`. Fields that are left out keep their value. */
export const updateShotSchema = patchOf(shotFields);

/** A shot as the API returns it. */
export const shotSchema = z.object({
  id: z.uuid(),
  sceneId: z.uuid(),
  code: z.string(),
  size: z.enum(SHOT_SIZES),
  lensMm: z.int().nullable(),
  movement: z.enum(CAMERA_MOVEMENTS),
  estMinutes: z.int(),
  notes: z.string().nullable(),
  status: z.enum(SHOT_STATUSES),
  /** When the shot was marked as done; `null` for every other status. Set by the server. */
  doneAt: z.iso.datetime().nullable(),
});

/** Validated data of a new shot. */
export type CreateShotInput = z.infer<typeof createShotSchema>;
/** Validated changes to a shot. */
export type UpdateShotInput = z.infer<typeof updateShotSchema>;
/** A shot as the API returns it. */
export type Shot = z.infer<typeof shotSchema>;

/**
 * Fixed vocabularies of the planning domain. The database enums, the Zod request schemas and the
 * UI select options are all built from these lists, so a value can only be added in one place.
 *
 * @packageDocumentation
 */

/** Interior or exterior scene, as in a screenplay slug line ("INT." / "EXT."). */
export const SCENE_SETTINGS = ['INT', 'EXT'] as const;

/** One of {@link SCENE_SETTINGS}. Only `EXT` scenes are checked against daylight and weather. */
export type SceneSetting = (typeof SCENE_SETTINGS)[number];

/** Time of day a scene is written for; decides which light it needs. */
export const TIMES_OF_DAY = ['DAY', 'NIGHT', 'DAWN', 'DUSK'] as const;

/** One of {@link TIMES_OF_DAY}. */
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

/** Shot sizes, from extreme wide shot to insert. */
export const SHOT_SIZES = ['EWS', 'WS', 'MS', 'MCU', 'CU', 'ECU', 'INSERT'] as const;

/** One of {@link SHOT_SIZES}. */
export type ShotSize = (typeof SHOT_SIZES)[number];

/** How the camera moves during a shot. */
export const CAMERA_MOVEMENTS = [
  'STATIC',
  'PAN',
  'TILT',
  'DOLLY',
  'HANDHELD',
  'GIMBAL',
  'DRONE',
] as const;

/** One of {@link CAMERA_MOVEMENTS}. */
export type CameraMovement = (typeof CAMERA_MOVEMENTS)[number];

/** Progress of a shot on set: planned, done (in the can) or cut from the day. */
export const SHOT_STATUSES = ['PLANNED', 'DONE', 'CUT'] as const;

/** One of {@link SHOT_STATUSES}. */
export type ShotStatus = (typeof SHOT_STATUSES)[number];

/** Allowed estimated duration of one shot, in whole minutes (inclusive bounds). */
export const SHOT_MINUTES = { min: 1, max: 480 } as const;

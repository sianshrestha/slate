/**
 * Contracts of the shoot day endpoints.
 *
 * @packageDocumentation
 */
import { z } from 'zod';
import { timelineSchema } from '../timeline.js';
import { sceneSchema } from './scene.js';
import { shotSchema } from './shot.js';
import { patchOf, requiredText } from './text.js';

/** Most shots one day can hold; far above what a crew shoots in a day. */
export const MAX_SHOTS_PER_DAY = 200;

const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a time as HH:MM.');

/**
 * Checks that a name is an IANA timezone this system knows. Fixed offsets such as `+01:00` are
 * refused, because they ignore daylight saving time.
 *
 * @param name - The timezone name.
 * @returns `true` for a known zone.
 */
function isTimezone(name: string): boolean {
  if (!/^[A-Za-z]/.test(name)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/**
 * The point for which sun times and weather are looked up. Always sent as a whole, so coordinates
 * and timezone cannot come from two different places.
 */
export const weatherPointSchema = z.object(
  {
    name: requiredText(200, 'Choose a place.'),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    timezone: z.string().refine(isTimezone, 'Unknown timezone.'),
  },
  'Choose a place.',
);

const shootDayFields = z.object({
  /** Local calendar date of the call and the start of shooting. */
  date: z.iso.date('Enter a date.'),
  /** When the crew arrives, as local wall-clock time `HH:MM`. */
  callTime: timeOfDay,
  /** When the first shot starts; on the same date, not before the call. */
  shootingStarts: timeOfDay,
  /** Planned end. A time earlier than the start of shooting means after midnight. */
  plannedWrap: timeOfDay.nullable(),
  /** Where the crew meets, in the planner's own words. */
  locationLabel: requiredText(200, 'Enter a location.'),
  place: weatherPointSchema,
});

/** Shown at `shootingStarts` when it is before the call. */
export const START_BEFORE_CALL_MESSAGE = 'Shooting cannot start before the call time.';

/**
 * Checks that shooting does not start before the call.
 *
 * @param day - The day to check.
 * @param day.callTime - Call time, `HH:MM`.
 * @param day.shootingStarts - Start of shooting, `HH:MM`.
 * @returns `true` if the times are in order.
 */
export function startsAfterCall(day: { callTime: string; shootingStarts: string }): boolean {
  return day.shootingStarts >= day.callTime;
}

/** Body of `POST /api/projects/:projectId/days`. */
export const createShootDaySchema = shootDayFields
  .partial({ plannedWrap: true })
  .refine(startsAfterCall, { path: ['shootingStarts'], message: START_BEFORE_CALL_MESSAGE });

/**
 * Body of `PATCH /api/days/:dayId`. Fields that are left out keep their value; the server checks
 * the order of the times against the stored ones.
 */
export const updateShootDaySchema = patchOf(shootDayFields);

/** Body of `PUT /api/days/:dayId/shots`: the complete new order of the day. */
export const dayOrderSchema = z.object({
  shotIds: z
    .array(z.uuid())
    .max(MAX_SHOTS_PER_DAY, `Schedule at most ${MAX_SHOTS_PER_DAY} shots per day.`)
    .refine((ids) => new Set(ids).size === ids.length, 'A shot can be scheduled only once.'),
});

/** A shoot day as the API returns it. */
export const shootDaySchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  date: z.iso.date(),
  callTime: timeOfDay,
  shootingStarts: timeOfDay,
  plannedWrap: timeOfDay.nullable(),
  locationLabel: z.string(),
  place: z.object({
    name: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    timezone: z.string(),
  }),
});

/** An entry of a project's list of shoot days. */
export const shootDaySummarySchema = shootDaySchema.extend({
  /** Number of scheduled shots. */
  shotCount: z.int().nonnegative(),
});

/** A shoot day with its shots in shooting order and their computed times. */
export const shootDayWithShotsSchema = shootDaySchema.extend({
  shots: z.array(shotSchema.extend({ scene: sceneSchema })),
  timeline: timelineSchema,
});

/** The point for which sun times and weather are looked up. */
export type WeatherPoint = z.infer<typeof weatherPointSchema>;
/** Validated data of a new shoot day. */
export type CreateShootDayInput = z.infer<typeof createShootDaySchema>;
/** Validated changes to a shoot day. */
export type UpdateShootDayInput = z.infer<typeof updateShootDaySchema>;
/** Validated new order of a day. */
export type DayOrderInput = z.infer<typeof dayOrderSchema>;
/** A shoot day as the API returns it. */
export type ShootDay = z.infer<typeof shootDaySchema>;
/** An entry of a project's list of shoot days. */
export type ShootDaySummary = z.infer<typeof shootDaySummarySchema>;
/** A shoot day with its shots in shooting order. */
export type ShootDayWithShots = z.infer<typeof shootDayWithShotsSchema>;
/** A scheduled shot with its scene. */
export type ScheduledShot = ShootDayWithShots['shots'][number];

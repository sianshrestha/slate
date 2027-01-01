/**
 * PostgreSQL schema (Drizzle). Migrations in `./migrations` are generated from this file with
 * `npm run db:generate`; never edit a generated migration by hand.
 *
 * Conventions:
 * - Primary keys are random UUIDs, so IDs reveal nothing about other users' data.
 * - Child rows are deleted with their parent (`ON DELETE CASCADE`).
 * - Shoot times are local wall-clock values (`date`, `time`) stored next to the day's IANA
 *   timezone. They become instants only inside the domain layer, which keeps call times stable
 *   across daylight-saving changes.
 *
 * @packageDocumentation
 */
import {
  CAMERA_MOVEMENTS,
  SCENE_SETTINGS,
  SHOT_MINUTES,
  SHOT_SIZES,
  SHOT_STATUSES,
  TIMES_OF_DAY,
} from '@slate/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  customType,
  date,
  index,
  integer,
  json,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

/** Case-insensitive text (PostgreSQL `citext` extension), used for e-mail addresses. */
const citext = customType<{ data: string }>({
  dataType: () => 'citext',
});

/** `created_at` / `updated_at` columns shared by user-editable tables. */
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** Interior / exterior (`INT`, `EXT`). */
export const sceneSetting = pgEnum('scene_setting', SCENE_SETTINGS);
/** Written time of day of a scene. */
export const timeOfDay = pgEnum('time_of_day', TIMES_OF_DAY);
/** Shot size. */
export const shotSize = pgEnum('shot_size', SHOT_SIZES);
/** Camera movement. */
export const cameraMovement = pgEnum('camera_movement', CAMERA_MOVEMENTS);
/** On-set progress of a shot. */
export const shotStatus = pgEnum('shot_status', SHOT_STATUSES);

/** Registered users. The e-mail address is unique regardless of letter case. */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: citext('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: text('display_name').notNull(),
  createdAt: timestamps.createdAt,
});

/**
 * Login sessions, in the layout `connect-pg-simple` expects (table `session`, columns `sid`,
 * `sess`, `expire`). Defined here so the migrations create it, not the session store at runtime.
 */
export const sessions = pgTable(
  'session',
  {
    sid: varchar('sid').primaryKey(),
    sess: json('sess').notNull(),
    expire: timestamp('expire', { precision: 6 }).notNull(),
  },
  (t) => [index('IDX_session_expire').on(t.expire)],
);

/** Film projects, each owned by one user. */
export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    logline: text('logline'),
    ...timestamps,
  },
  (t) => [index('projects_owner_id_idx').on(t.ownerId)],
);

/** Scenes of a project. The scene number (e.g. `4`, `4A`) is unique within its project. */
export const scenes = pgTable(
  'scenes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    setting: sceneSetting('setting').notNull(),
    timeOfDay: timeOfDay('time_of_day').notNull(),
    locationName: text('location_name').notNull(),
    synopsis: text('synopsis'),
  },
  (t) => [unique('scenes_project_number_unique').on(t.projectId, t.number)],
);

/** Shots of a scene. The shot code (e.g. `4C`) is unique within its scene. */
export const shots = pgTable(
  'shots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sceneId: uuid('scene_id')
      .notNull()
      .references(() => scenes.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    size: shotSize('size').notNull(),
    lensMm: integer('lens_mm'),
    movement: cameraMovement('movement').notNull().default('STATIC'),
    estMinutes: integer('est_minutes').notNull(),
    notes: text('notes'),
    status: shotStatus('status').notNull().default('PLANNED'),
    /** When the shot was marked as done; the delay on set is measured from it. */
    doneAt: timestamp('done_at', { withTimezone: true }),
  },
  (t) => [
    unique('shots_scene_code_unique').on(t.sceneId, t.code),
    check('shots_done_at_only_if_done', sql`${t.doneAt} IS NULL OR ${t.status} = 'DONE'`),
    check(
      'shots_est_minutes_range',
      sql`${t.estMinutes} BETWEEN ${sql.raw(String(SHOT_MINUTES.min))} AND ${sql.raw(String(SHOT_MINUTES.max))}`,
    ),
  ],
);

/** Shoot days of a project: date, local call times and the location the conditions are checked for. */
export const shootDays = pgTable(
  'shoot_days',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    callTime: time('call_time').notNull(),
    shootingStarts: time('shooting_starts').notNull(),
    plannedWrap: time('planned_wrap'),
    locationLabel: text('location_label').notNull(),
    placeName: text('place_name').notNull(),
    latitude: numeric('latitude', { precision: 8, scale: 5, mode: 'number' }).notNull(),
    longitude: numeric('longitude', { precision: 8, scale: 5, mode: 'number' }).notNull(),
    timezone: text('timezone').notNull(),
    shareToken: text('share_token').unique(),
  },
  (t) => [
    index('shoot_days_project_id_idx').on(t.projectId),
    check('shoot_days_latitude_range', sql`${t.latitude} BETWEEN -90 AND 90`),
    check('shoot_days_longitude_range', sql`${t.longitude} BETWEEN -180 AND 180`),
  ],
);

/**
 * The ordered shots of a shoot day. A shot is scheduled on at most one day, and positions are
 * unique per day. Reordering replaces a day's rows in one transaction (ADR-0015).
 */
export const dayShots = pgTable(
  'day_shots',
  {
    shootDayId: uuid('shoot_day_id')
      .notNull()
      .references(() => shootDays.id, { onDelete: 'cascade' }),
    shotId: uuid('shot_id')
      .notNull()
      .references(() => shots.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.shootDayId, t.shotId] }),
    unique('day_shots_shot_unique').on(t.shotId),
    unique('day_shots_day_position_unique').on(t.shootDayId, t.position),
    check('day_shots_position_non_negative', sql`${t.position} >= 0`),
  ],
);

/**
 * Cached Open-Meteo forecasts, keyed by coordinates rounded to 2 decimals and the local date.
 * Entries older than 60 minutes are refreshed, but kept as a fallback if the API is unreachable.
 */
export const weatherCache = pgTable(
  'weather_cache',
  {
    latKey: numeric('lat_key', { precision: 5, scale: 2, mode: 'number' }).notNull(),
    lonKey: numeric('lon_key', { precision: 5, scale: 2, mode: 'number' }).notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull(),
    payload: jsonb('payload').notNull(),
  },
  (t) => [primaryKey({ columns: [t.latKey, t.lonKey, t.date] })],
);

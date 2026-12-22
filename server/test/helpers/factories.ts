/**
 * Test data builders. Each inserts one valid row with sensible defaults that a test can override,
 * so a test only spells out the fields it is about.
 *
 * @packageDocumentation
 */
import { randomUUID } from 'node:crypto';
import type { Database } from '../../src/db/client.js';
import { dayShots, projects, scenes, shootDays, shots, users } from '../../src/db/schema.js';

/** Fixture location used across tests: Köln-Deutz. */
export const DEUTZ = {
  placeName: 'Köln-Deutz',
  latitude: 50.9375,
  longitude: 6.975,
  timezone: 'Europe/Berlin',
} as const;

/**
 * Inserts a user with a unique e-mail address.
 *
 * @param db - Test database.
 * @param values - Columns to override.
 * @returns The inserted row.
 */
export async function insertUser(db: Database, values: Partial<typeof users.$inferInsert> = {}) {
  const [row] = await db
    .insert(users)
    .values({
      email: `user-${randomUUID()}@slate.test`,
      passwordHash: 'not-a-real-hash',
      displayName: 'Test User',
      ...values,
    })
    .returning();
  return row!;
}

/**
 * Inserts a project owned by `ownerId`.
 *
 * @param db - Test database.
 * @param ownerId - Owning user.
 * @param values - Columns to override.
 * @returns The inserted row.
 */
export async function insertProject(
  db: Database,
  ownerId: string,
  values: Partial<typeof projects.$inferInsert> = {},
) {
  const [row] = await db
    .insert(projects)
    .values({ ownerId, title: 'Last Train to Deutz', ...values })
    .returning();
  return row!;
}

/**
 * Inserts an exterior day scene.
 *
 * @param db - Test database.
 * @param projectId - Parent project.
 * @param values - Columns to override.
 * @returns The inserted row.
 */
export async function insertScene(
  db: Database,
  projectId: string,
  values: Partial<typeof scenes.$inferInsert> = {},
) {
  const [row] = await db
    .insert(scenes)
    .values({
      projectId,
      number: '4',
      setting: 'EXT',
      timeOfDay: 'DAY',
      locationName: 'Rheinboulevard',
      ...values,
    })
    .returning();
  return row!;
}

/**
 * Inserts a 30-minute wide shot.
 *
 * @param db - Test database.
 * @param sceneId - Parent scene.
 * @param values - Columns to override.
 * @returns The inserted row.
 */
export async function insertShot(
  db: Database,
  sceneId: string,
  values: Partial<typeof shots.$inferInsert> = {},
) {
  const [row] = await db
    .insert(shots)
    .values({ sceneId, code: '4A', size: 'WS', estMinutes: 30, ...values })
    .returning();
  return row!;
}

/**
 * Inserts a shoot day in Köln-Deutz on 13 Dec 2026.
 *
 * @param db - Test database.
 * @param projectId - Parent project.
 * @param values - Columns to override.
 * @returns The inserted row.
 */
export async function insertShootDay(
  db: Database,
  projectId: string,
  values: Partial<typeof shootDays.$inferInsert> = {},
) {
  const [row] = await db
    .insert(shootDays)
    .values({
      projectId,
      date: '2026-12-13',
      callTime: '13:00',
      shootingStarts: '14:00',
      locationLabel: 'Riverside',
      ...DEUTZ,
      ...values,
    })
    .returning();
  return row!;
}

/**
 * Schedules a shot on a day at a position.
 *
 * @param db - Test database.
 * @param shootDayId - The day.
 * @param shotId - The shot.
 * @param position - Zero-based position in the day.
 * @returns The inserted row.
 */
export async function scheduleShot(
  db: Database,
  shootDayId: string,
  shotId: string,
  position: number,
) {
  const [row] = await db.insert(dayShots).values({ shootDayId, shotId, position }).returning();
  return row!;
}

/**
 * Database schema tests (T-DB-01 … T-DB-12): the constraints the API will rely on, checked against
 * real PostgreSQL SQL running in-process (PGlite) with the production migrations.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dayShots, scenes, shootDays, shots, users } from '../../src/db/schema.js';
import { createTestDatabase, pgError, type TestDatabase } from '../helpers/database.js';
import {
  insertProject,
  insertScene,
  insertShootDay,
  insertShot,
  insertUser,
  scheduleShot,
} from '../helpers/factories.js';

/** PostgreSQL SQLSTATE codes asserted below. */
const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';
const INVALID_TEXT_REPRESENTATION = '22P02';

let testDb: TestDatabase;

beforeAll(async () => {
  testDb = await createTestDatabase();
});

afterAll(async () => {
  await testDb.close();
});

/**
 * Creates a user who owns a project with one scene.
 *
 * @returns The inserted user, project and scene rows.
 */
async function sceneFixture() {
  const { db } = testDb;
  const user = await insertUser(db);
  const project = await insertProject(db, user.id);
  const scene = await insertScene(db, project.id);
  return { user, project, scene };
}

describe('migrations', () => {
  it('T-DB-01 create every table and enable citext on an empty database', async () => {
    const tables = await testDb.client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`,
    );
    expect(tables.rows.map((r) => r.table_name)).toEqual([
      'day_shots',
      'projects',
      'scenes',
      'session',
      'shoot_days',
      'shots',
      'users',
      'weather_cache',
    ]);

    const ext = await testDb.client.query(`SELECT 1 FROM pg_extension WHERE extname = 'citext'`);
    expect(ext.rows).toHaveLength(1);
  });
});

describe('users', () => {
  it('T-DB-02 reject a second account whose e-mail differs only in letter case', async () => {
    const { db } = testDb;
    await insertUser(db, { email: 'Director@Slate.test' });

    const error = await pgError(insertUser(db, { email: 'director@slate.test' }));
    expect(error).toEqual({ code: UNIQUE_VIOLATION, constraint: 'users_email_unique' });

    const [found] = await db.select().from(users).where(eq(users.email, 'DIRECTOR@slate.TEST'));
    expect(found?.email).toBe('Director@Slate.test');
  });
});

describe('cascading deletes', () => {
  it('T-DB-03 deleting a user removes their projects, scenes, shots, days and schedule', async () => {
    const { db } = testDb;
    const { user, project, scene } = await sceneFixture();
    const shot = await insertShot(db, scene.id);
    const day = await insertShootDay(db, project.id);
    await scheduleShot(db, day.id, shot.id, 0);

    await db.delete(users).where(eq(users.id, user.id));

    expect(await db.select().from(scenes).where(eq(scenes.projectId, project.id))).toEqual([]);
    expect(await db.select().from(shots).where(eq(shots.id, shot.id))).toEqual([]);
    expect(await db.select().from(shootDays).where(eq(shootDays.id, day.id))).toEqual([]);
    expect(await db.select().from(dayShots).where(eq(dayShots.shootDayId, day.id))).toEqual([]);
  });
});

describe('shots', () => {
  it('T-DB-04 accept 1 and 480 estimated minutes and reject 0 and 481', async () => {
    const { db } = testDb;
    const { scene } = await sceneFixture();

    await expect(insertShot(db, scene.id, { code: 'MIN', estMinutes: 1 })).resolves.toBeDefined();
    await expect(insertShot(db, scene.id, { code: 'MAX', estMinutes: 480 })).resolves.toBeDefined();

    for (const estMinutes of [0, 481]) {
      const error = await pgError(insertShot(db, scene.id, { code: `X${estMinutes}`, estMinutes }));
      expect(error).toEqual({ code: CHECK_VIOLATION, constraint: 'shots_est_minutes_range' });
    }
  });

  it('T-DB-05 keep shot codes unique within a scene but allow the same code in another scene', async () => {
    const { db } = testDb;
    const { project, scene } = await sceneFixture();
    const otherScene = await insertScene(db, project.id, { number: '5' });
    await insertShot(db, scene.id, { code: '4A' });

    const error = await pgError(insertShot(db, scene.id, { code: '4A' }));
    expect(error).toEqual({ code: UNIQUE_VIOLATION, constraint: 'shots_scene_code_unique' });

    await expect(insertShot(db, otherScene.id, { code: '4A' })).resolves.toBeDefined();
  });

  it('T-DB-12 keep a time of completion only for a shot that is done', async () => {
    const { db } = testDb;
    const { scene } = await sceneFixture();
    const doneAt = new Date();

    await insertShot(db, scene.id, { code: 'D', status: 'DONE', doneAt });
    const error = await pgError(insertShot(db, scene.id, { code: 'P', doneAt }));
    expect(error).toEqual({ code: CHECK_VIOLATION, constraint: 'shots_done_at_only_if_done' });
  });

  it('T-DB-06 apply defaults: STATIC movement, PLANNED status, random UUID', async () => {
    const { db } = testDb;
    const { scene } = await sceneFixture();
    const shot = await insertShot(db, scene.id);

    expect(shot.movement).toBe('STATIC');
    expect(shot.status).toBe('PLANNED');
    expect(shot.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('T-DB-07 reject a value outside an enum', async () => {
    const { db } = testDb;
    const { scene } = await sceneFixture();

    const error = await pgError(insertShot(db, scene.id, { size: 'XL' as never }));
    expect(error.code).toBe(INVALID_TEXT_REPRESENTATION);
  });
});

describe('day schedule', () => {
  it('T-DB-08 schedule a shot on at most one day (database side of T-ORD-03)', async () => {
    const { db } = testDb;
    const { project, scene } = await sceneFixture();
    const shot = await insertShot(db, scene.id);
    const saturday = await insertShootDay(db, project.id);
    const sunday = await insertShootDay(db, project.id, { date: '2026-12-14' });
    await scheduleShot(db, saturday.id, shot.id, 0);

    const error = await pgError(scheduleShot(db, sunday.id, shot.id, 0));
    expect(error).toEqual({ code: UNIQUE_VIOLATION, constraint: 'day_shots_shot_unique' });
  });

  it('T-DB-09 keep positions unique and non-negative, and allow replacing the order in one transaction', async () => {
    const { db } = testDb;
    const { project, scene } = await sceneFixture();
    const day = await insertShootDay(db, project.id);
    const [a, b, c] = await Promise.all(
      ['4A', '4B', '4C'].map((code) => insertShot(db, scene.id, { code })),
    );
    await scheduleShot(db, day.id, a!.id, 0);
    await scheduleShot(db, day.id, b!.id, 1);

    const duplicate = await pgError(scheduleShot(db, day.id, c!.id, 1));
    expect(duplicate).toEqual({
      code: UNIQUE_VIOLATION,
      constraint: 'day_shots_day_position_unique',
    });
    const negative = await pgError(scheduleShot(db, day.id, c!.id, -1));
    expect(negative).toEqual({
      code: CHECK_VIOLATION,
      constraint: 'day_shots_position_non_negative',
    });

    // ADR-0015: replace the whole order atomically.
    const newOrder = [c!.id, a!.id, b!.id];
    await db.transaction(async (tx) => {
      await tx.delete(dayShots).where(eq(dayShots.shootDayId, day.id));
      await tx
        .insert(dayShots)
        .values(newOrder.map((shotId, position) => ({ shootDayId: day.id, shotId, position })));
    });

    const rows = await db
      .select()
      .from(dayShots)
      .where(eq(dayShots.shootDayId, day.id))
      .orderBy(dayShots.position);
    expect(rows.map((r) => [r.shotId, r.position])).toEqual(newOrder.map((id, i) => [id, i]));
  });
});

describe('shoot days', () => {
  it('T-DB-10 store dates and call times as wall-clock values, unaffected by the session time zone', async () => {
    const { db, client } = testDb;
    const { project } = await sceneFixture();
    // 25 Oct 2026: clocks go back in Europe/Berlin, the classic "call time shifts by an hour" day.
    const day = await insertShootDay(db, project.id, {
      date: '2026-10-25',
      callTime: '06:30',
      shootingStarts: '07:15',
    });

    await client.exec(`SET TIME ZONE 'America/New_York'`);
    try {
      const [stored] = await db.select().from(shootDays).where(eq(shootDays.id, day.id));
      expect(stored).toMatchObject({
        date: '2026-10-25',
        callTime: '06:30:00',
        shootingStarts: '07:15:00',
        timezone: 'Europe/Berlin',
        latitude: 50.9375,
        longitude: 6.975,
      });
    } finally {
      await client.exec(`RESET TIME ZONE`);
    }
  });

  it('T-DB-11 reject coordinates outside the valid latitude and longitude ranges', async () => {
    const { db } = testDb;
    const { project } = await sceneFixture();

    expect(await pgError(insertShootDay(db, project.id, { latitude: 90.5 }))).toEqual({
      code: CHECK_VIOLATION,
      constraint: 'shoot_days_latitude_range',
    });
    expect(await pgError(insertShootDay(db, project.id, { longitude: -180.5 }))).toEqual({
      code: CHECK_VIOLATION,
      constraint: 'shoot_days_longitude_range',
    });
  });
});

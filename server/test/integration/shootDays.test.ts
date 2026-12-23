import {
  placeSchema,
  projectSummarySchema,
  sceneWithShotsSchema,
  shootDaySchema,
  shootDaySummarySchema,
  shootDayWithShotsSchema,
  type Place,
} from '@slate/shared';
import { asc, eq } from 'drizzle-orm';
import type { Express } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayShots, shots, users } from '../../src/db/schema.js';
import { apiError, registerUser, type TestUser } from '../helpers/api.js';
import { createTestApp } from '../helpers/app.js';
import { createTestDatabase, type TestDatabase } from '../helpers/database.js';
import {
  insertProject,
  insertScene,
  insertShootDay,
  insertShot,
  scheduleShot,
} from '../helpers/factories.js';

const DAY = {
  date: '2026-12-13',
  callTime: '13:00',
  shootingStarts: '14:00',
  locationLabel: 'Rheinboulevard',
  place: { name: 'Köln-Deutz', latitude: 50.9375, longitude: 6.975, timezone: 'Europe/Berlin' },
};

let database: TestDatabase;
let app: Express;
let mira: TestUser;
let now: Date;
const search = vi.fn<(query: string) => Promise<Place[]>>();

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());

beforeEach(async () => {
  await database.db.delete(users);
  now = new Date('2026-12-13T12:00:00Z');
  search.mockReset();
  app = createTestApp(database, { places: { search }, clock: () => now });
  mira = await registerUser(app);
});

/**
 * Inserts a project of Mira's with a scene, the shots 4A, 4B and 4C, and an empty shoot day.
 *
 * @returns IDs of the project, the day and the three shots.
 */
async function plan() {
  const project = await insertProject(database.db, mira.id);
  const scene = await insertScene(database.db, project.id);
  const ids: string[] = [];
  for (const code of ['4A', '4B', '4C']) {
    ids.push((await insertShot(database.db, scene.id, { code })).id);
  }
  const day = await insertShootDay(database.db, project.id);
  const [a, b, c] = ids as [string, string, string];
  return { projectId: project.id, sceneId: scene.id, dayId: day.id, a, b, c };
}

/**
 * Reads the stored order of a day.
 *
 * @param dayId - The day.
 * @returns Position and shot of every row.
 */
function storedOrder(dayId: string) {
  return database.db
    .select({ position: dayShots.position, shotId: dayShots.shotId })
    .from(dayShots)
    .where(eq(dayShots.shootDayId, dayId))
    .orderBy(asc(dayShots.position));
}

describe('shoot days', () => {
  it('creates, reads, changes and deletes a day', async () => {
    const { projectId } = await plan();
    const created = await mira.agent.post(`/api/projects/${projectId}/days`).send(DAY);
    expect(created.status).toBe(201);
    const day = shootDaySchema.strict().parse(created.body);
    expect(day).toMatchObject({ ...DAY, projectId, plannedWrap: null });

    const url = `/api/days/${day.id}`;
    expect((await mira.agent.get(url).expect(200)).body).toMatchObject({
      ...day,
      shots: [],
      timeline: { entries: [], wrapTime: '14:00' },
    });

    const place = {
      name: 'Lisbon',
      latitude: 38.71667,
      longitude: -9.13333,
      timezone: 'Europe/Lisbon',
    };
    const changed = await mira.agent.patch(url).send({ plannedWrap: '02:00', place });
    expect(changed.body).toEqual({ ...day, plannedWrap: '02:00', place });

    await mira.agent.delete(url).expect(204);
    await mira.agent.get(url).expect(404);
  });

  it('checks a changed time against the stored one', async () => {
    const { dayId } = await plan(); // call 13:00, start 14:00
    const url = `/api/days/${dayId}`;
    for (const body of [{ callTime: '14:01' }, { shootingStarts: '12:59' }]) {
      const response = await mira.agent.patch(url).send(body);
      expect(response.status).toBe(400);
      expect(apiError(response).details?.[0]?.path).toBe('shootingStarts');
    }
    await mira.agent.patch(url).send({ callTime: '15:00', shootingStarts: '15:30' }).expect(200);
  });

  it('lists the days of a project in calendar order with their number of shots', async () => {
    const { projectId, dayId, a, b } = await plan(); // 13 Dec, 13:00
    await insertShootDay(database.db, projectId, { date: '2026-12-13', callTime: '08:00' });
    await insertShootDay(database.db, projectId, { date: '2026-11-30' });
    await scheduleShot(database.db, dayId, a, 0);
    await scheduleShot(database.db, dayId, b, 1);

    const response = await mira.agent.get(`/api/projects/${projectId}/days`).expect(200);
    const list = shootDaySummarySchema.strict().array().parse(response.body);
    expect(list.map((d) => [d.date, d.callTime, d.shotCount])).toEqual([
      ['2026-11-30', '13:00', 0],
      ['2026-12-13', '08:00', 0],
      ['2026-12-13', '13:00', 2],
    ]);
  });

  it('keeps the shots when their day is deleted', async () => {
    const { dayId, a } = await plan();
    await scheduleShot(database.db, dayId, a, 0);
    await mira.agent.delete(`/api/days/${dayId}`).expect(204);
    expect(await database.db.select().from(shots)).toHaveLength(3);
    expect(await storedOrder(dayId)).toEqual([]);
  });
});

describe('PUT /api/days/:dayId/shots', () => {
  it('T-ORD-01: stores the order as positions 0..n-1 and returns it', async () => {
    const { dayId, a, b, c } = await plan();
    const url = `/api/days/${dayId}/shots`;
    await mira.agent
      .put(url)
      .send({ shotIds: [a, b, c] })
      .expect(200);
    const response = await mira.agent
      .put(url)
      .send({ shotIds: [c, a, b] })
      .expect(200);

    expect(await storedOrder(dayId)).toEqual([
      { position: 0, shotId: c },
      { position: 1, shotId: a },
      { position: 2, shotId: b },
    ]);
    const day = shootDayWithShotsSchema.strict().parse(response.body);
    expect(day.shots.map((shot) => shot.code)).toEqual(['4C', '4A', '4B']);
    // Three shots of 30 minutes, shooting starts at 14:00.
    expect(day.timeline.entries.map((entry) => [entry.shotId, entry.startTime])).toEqual([
      [c, '14:00'],
      [a, '14:30'],
      [b, '15:00'],
    ]);
    expect(day.timeline.wrapTime).toBe('15:30');
    expect(day.shots[0]?.scene).toMatchObject({ number: '4', setting: 'EXT' });
    expect((await mira.agent.get(`/api/days/${dayId}`)).body).toEqual(response.body);
  });

  it('takes left-out shots off the day, and all of them with an empty list', async () => {
    const { dayId, a, b, c } = await plan();
    const url = `/api/days/${dayId}/shots`;
    await mira.agent
      .put(url)
      .send({ shotIds: [a, b, c] })
      .expect(200);
    await mira.agent
      .put(url)
      .send({ shotIds: [b] })
      .expect(200);
    expect(await storedOrder(dayId)).toEqual([{ position: 0, shotId: b }]);
    await mira.agent.put(url).send({ shotIds: [] }).expect(200);
    expect(await storedOrder(dayId)).toEqual([]);
  });

  it('T-ORD-02: refuses shots of another project and keeps the old order', async () => {
    const { dayId, a, b } = await plan();
    const url = `/api/days/${dayId}/shots`;
    await mira.agent
      .put(url)
      .send({ shotIds: [a, b] })
      .expect(200);
    const before = await storedOrder(dayId);

    const other = await insertProject(database.db, mira.id);
    const scene = await insertScene(database.db, other.id);
    const foreign = await insertShot(database.db, scene.id);
    const response = await mira.agent.put(url).send({ shotIds: [b, foreign.id, a] });

    expect(response.status).toBe(400);
    expect(apiError(response).details?.[0]?.path).toBe('shotIds');
    expect(await storedOrder(dayId)).toEqual(before);
  });

  it('T-ORD-03: refuses a shot of another day with 409 and keeps the old order', async () => {
    const { projectId, dayId, a, b, c } = await plan();
    const second = await insertShootDay(database.db, projectId, { date: '2026-12-14' });
    await mira.agent
      .put(`/api/days/${dayId}/shots`)
      .send({ shotIds: [a, b] })
      .expect(200);
    await mira.agent
      .put(`/api/days/${second.id}/shots`)
      .send({ shotIds: [c] })
      .expect(200);

    const response = await mira.agent.put(`/api/days/${second.id}/shots`).send({ shotIds: [a, c] });
    expect(response.status).toBe(409);
    expect(apiError(response).code).toBe('CONFLICT');
    expect(await storedOrder(second.id)).toEqual([{ position: 0, shotId: c }]);
  });
});

describe('schedule in other lists', () => {
  it('shows the scheduled day of each shot in the scene list', async () => {
    const { projectId, dayId, a } = await plan();
    await scheduleShot(database.db, dayId, a, 0);
    const response = await mira.agent.get(`/api/projects/${projectId}/scenes`).expect(200);
    const [scene] = sceneWithShotsSchema.strict().array().parse(response.body);
    expect(scene?.shots.map((shot) => shot.scheduledOn)).toEqual([
      { dayId, date: '2026-12-13' },
      null,
      null,
    ]);
  });

  it('shows the next shoot date, counting today in the timezone of the day', async () => {
    const { projectId } = await plan(); // 13 Dec in Berlin
    await insertShootDay(database.db, projectId, { date: '2026-12-20' });
    const nextDate = async () => {
      const response = await mira.agent.get('/api/projects').expect(200);
      return projectSummarySchema.strict().array().parse(response.body)[0]?.nextShootDate;
    };

    expect(await nextDate()).toBe('2026-12-13');
    now = new Date('2026-12-13T22:59:00Z'); // 23:59 in Berlin
    expect(await nextDate()).toBe('2026-12-13');
    now = new Date('2026-12-13T23:00:00Z'); // midnight in Berlin, still 13 Dec in UTC
    expect(await nextDate()).toBe('2026-12-20');
    now = new Date('2026-12-25T12:00:00Z');
    expect(await nextDate()).toBeNull();
  });
});

describe('GET /api/places', () => {
  it('returns the places found', async () => {
    const place = {
      ...DAY.place,
      region: 'North Rhine-Westphalia',
      country: 'Germany',
      countryCode: 'DE',
    };
    search.mockResolvedValue([place]);
    const response = await mira.agent.get('/api/places').query({ q: ' Köln ' }).expect(200);
    expect(placeSchema.strict().array().parse(response.body)).toEqual([place]);
    expect(search).toHaveBeenCalledWith('Köln');
  });

  it.each(['?q=K', '?q=%20K%20', '', '?q=Bonn&q=Berlin'])(
    'T-PLC-01: answers "%s" with 400 without searching',
    async (query) => {
      const response = await mira.agent.get(`/api/places${query}`);
      expect(response.status).toBe(400);
      expect(apiError(response).details?.[0]?.path).toBe('q');
      expect(search).not.toHaveBeenCalled();
    },
  );

  it('says so when the search is not available', async () => {
    search.mockRejectedValue(new Error('timeout'));
    const response = await mira.agent.get('/api/places?q=Bonn');
    expect(response.status).toBe(503);
    expect(apiError(response).code).toBe('SERVICE_UNAVAILABLE');
    expect(JSON.stringify(response.body)).not.toContain('timeout');
  });
});

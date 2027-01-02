import { randomUUID } from 'node:crypto';
import {
  projectSchema,
  projectSummarySchema,
  sceneSchema,
  sceneWithShotsSchema,
  shootDayWithShotsSchema,
  shotSchema,
} from '@slate/shared';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dayShots, projects, scenes, shootDays, shots, users } from '../../src/db/schema.js';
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

const DEUTZ_POINT = {
  name: 'Köln-Deutz',
  latitude: 50.9375,
  longitude: 6.975,
  timezone: 'Europe/Berlin',
};
const SCENE = { number: '4', setting: 'EXT', timeOfDay: 'DAY', locationName: 'Rheinboulevard' };
const DAY = {
  date: '2026-12-14',
  callTime: '08:00',
  shootingStarts: '09:00',
  locationLabel: 'Riverside',
  place: DEUTZ_POINT,
};
const SHOT = { code: '4A', size: 'WS', estMinutes: 30 };

let database: TestDatabase;
let app: Express;
let mira: TestUser;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());

beforeEach(async () => {
  await database.db.delete(users); // cascades to everything else
  app = createTestApp(database);
  mira = await registerUser(app);
});

/**
 * Inserts a project of Mira's with one scene, one shot and one shoot day.
 *
 * @returns The rows.
 */
async function plan() {
  const project = await insertProject(database.db, mira.id);
  const scene = await insertScene(database.db, project.id);
  const shot = await insertShot(database.db, scene.id);
  const day = await insertShootDay(database.db, project.id);
  return { project, scene, shot, day };
}

describe('projects', () => {
  it('creates, reads, changes and deletes a project', async () => {
    const created = await mira.agent.post('/api/projects').send({ title: ' Last Train to Deutz ' });
    expect(created.status).toBe(201);
    const project = projectSchema.strict().parse(created.body);
    expect(project).toMatchObject({ title: 'Last Train to Deutz', logline: null });

    const url = `/api/projects/${project.id}`;
    expect((await mira.agent.get(url).expect(200)).body).toEqual(project);

    const changed = await mira.agent.patch(url).send({ logline: 'Two strangers miss a train.' });
    expect(changed.body).toMatchObject({
      title: 'Last Train to Deutz',
      logline: 'Two strangers miss a train.',
    });

    await mira.agent.delete(url).expect(204);
    await mira.agent.get(url).expect(404);
  });

  it('clears the logline with null or an empty text', async () => {
    const { id } = await insertProject(database.db, mira.id, { logline: 'Old' });
    for (const logline of [null, '']) {
      const response = await mira.agent.patch(`/api/projects/${id}`).send({ logline });
      expect(response.body).toMatchObject({ logline: null });
    }
  });

  it('lists only own projects, newest first, with the number of shots', async () => {
    const other = await registerUser(app);
    await insertProject(database.db, other.id, { title: 'Not mine' });
    const old = await insertProject(database.db, mira.id, {
      title: 'Old',
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });
    await insertProject(database.db, mira.id, { title: 'New' });
    for (const number of ['1', '2']) {
      const scene = await insertScene(database.db, old.id, { number });
      await insertShot(database.db, scene.id, { code: `${number}A` });
      await insertShot(database.db, scene.id, { code: `${number}B` });
    }

    const response = await mira.agent.get('/api/projects').expect(200);
    const list = projectSummarySchema.strict().array().parse(response.body);
    expect(list.map((p) => [p.title, p.shotCount])).toEqual([
      ['New', 0],
      ['Old', 4],
    ]);
  });

  it('ignores an owner sent by the client', async () => {
    const other = await registerUser(app);
    await mira.agent.post('/api/projects').send({ title: 'Mine', ownerId: other.id }).expect(201);
    const [row] = await database.db.select().from(projects);
    expect(row?.ownerId).toBe(mira.id);
  });
});

describe('scenes', () => {
  it('creates, changes and deletes a scene', async () => {
    const project = await insertProject(database.db, mira.id);
    const created = await mira.agent.post(`/api/projects/${project.id}/scenes`).send(SCENE);
    expect(created.status).toBe(201);
    const scene = sceneSchema.strict().parse(created.body);
    expect(scene).toMatchObject({ ...SCENE, projectId: project.id, synopsis: null });

    const changed = await mira.agent.patch(`/api/scenes/${scene.id}`).send({ timeOfDay: 'DUSK' });
    expect(changed.body).toEqual({ ...scene, timeOfDay: 'DUSK' });

    await mira.agent.delete(`/api/scenes/${scene.id}`).expect(204);
    expect(await database.db.select().from(scenes)).toEqual([]);
  });

  it('lists scenes and shots in reading order', async () => {
    const project = await insertProject(database.db, mira.id);
    const ten = await insertScene(database.db, project.id, { number: '10' });
    await insertScene(database.db, project.id, { number: '4A' });
    await insertScene(database.db, project.id, { number: '4' });
    for (const code of ['10B', '10AA', '10A']) await insertShot(database.db, ten.id, { code });

    const response = await mira.agent.get(`/api/projects/${project.id}/scenes`).expect(200);
    const list = sceneWithShotsSchema.strict().array().parse(response.body);
    expect(list.map((s) => s.number)).toEqual(['4', '4A', '10']);
    expect(list.map((s) => s.shots.map((shot) => shot.code))).toEqual([
      [],
      [],
      ['10A', '10AA', '10B'],
    ]);
  });

  it('answers a duplicate number with 409, on create and on change', async () => {
    const { project } = await plan();
    const url = `/api/projects/${project.id}/scenes`;
    const duplicate = await mira.agent.post(url).send(SCENE);
    expect(duplicate.status).toBe(409);
    expect(apiError(duplicate).message).toBe('Scene 4 already exists in this project.');

    const second = await insertScene(database.db, project.id, { number: '5' });
    await mira.agent.patch(`/api/scenes/${second.id}`).send({ number: '4' }).expect(409);
    await mira.agent.patch(`/api/scenes/${second.id}`).send({ number: '5' }).expect(200);
  });
});

describe('shots', () => {
  it('creates, changes and deletes a shot', async () => {
    const { scene } = await plan();
    const created = await mira.agent
      .post(`/api/scenes/${scene.id}/shots`)
      .send({ ...SHOT, code: '4b', lensMm: 35 });
    expect(created.status).toBe(201);
    const shot = shotSchema.strict().parse(created.body);
    expect(shot).toMatchObject({
      sceneId: scene.id,
      code: '4B',
      lensMm: 35,
      movement: 'STATIC',
      status: 'PLANNED',
      notes: null,
    });

    const changed = await mira.agent.patch(`/api/shots/${shot.id}`).send({ lensMm: 50 });
    expect(changed.body).toEqual({ ...shot, lensMm: 50 });

    await mira.agent.delete(`/api/shots/${shot.id}`).expect(204);
    await mira.agent.delete(`/api/shots/${shot.id}`).expect(404);
  });

  it('T-SET-01: remembers when a shot was done until its status changes', async () => {
    const { scene, shot, day } = await plan();
    await scheduleShot(database.db, day.id, shot.id, 0);
    const change = async (body: object) => {
      const response = await mira.agent.patch(`/api/shots/${shot.id}`).send(body).expect(200);
      return shotSchema.strict().parse(response.body);
    };

    const before = new Date().toISOString();
    const done = await change({ status: 'DONE' });
    expect(done.status).toBe('DONE');
    expect(done.doneAt! >= before).toBe(true);
    expect(done.doneAt! <= new Date().toISOString()).toBe(true);

    // The dialog sends all fields again.
    expect(await change({ notes: 'Good take', status: 'DONE' })).toMatchObject({
      notes: 'Good take',
      doneAt: done.doneAt,
    });
    const planned = await mira.agent.get(`/api/days/${day.id}`).expect(200);
    expect(shootDayWithShotsSchema.parse(planned.body).shots[0]?.doneAt).toBe(done.doneAt);
    const listed = await mira.agent.get(`/api/projects/${scene.projectId}/scenes`).expect(200);
    expect(sceneWithShotsSchema.array().parse(listed.body)[0]?.shots[0]?.doneAt).toBe(done.doneAt);

    expect(await change({ status: 'CUT' })).toMatchObject({ status: 'CUT', doneAt: null });
    await change({ status: 'DONE' });
    expect(await change({ status: 'PLANNED' })).toMatchObject({ status: 'PLANNED', doneAt: null });

    const added = await mira.agent
      .post(`/api/scenes/${scene.id}/shots`)
      .send({ ...SHOT, code: '4B', status: 'DONE' })
      .expect(201);
    expect(shotSchema.parse(added.body).doneAt).not.toBeNull();
  });

  it('T-SET-02: ignores a time sent by the client', async () => {
    const { shot } = await plan();
    const response = await mira.agent
      .patch(`/api/shots/${shot.id}`)
      .send({ status: 'DONE', doneAt: '2020-01-01T00:00:00.000Z' });
    expect(shotSchema.parse(response.body).doneAt! > '2026').toBe(true);
  });

  it('T-VAL-01: answers 0 minutes with 400 and names the field', async () => {
    const { scene, shot } = await plan();
    const responses = [
      await mira.agent
        .post(`/api/scenes/${scene.id}/shots`)
        .send({ ...SHOT, code: '4B', estMinutes: 0 }),
      await mira.agent.patch(`/api/shots/${shot.id}`).send({ estMinutes: 0 }),
    ];
    for (const response of responses) {
      expect(response.status).toBe(400);
      expect(apiError(response).details).toEqual([
        { path: 'estMinutes', message: 'Enter 1 to 480 minutes.' },
      ]);
    }
  });

  it('T-VAL-02: answers a duplicate code in the scene with 409, ignoring letter case', async () => {
    const { project, scene } = await plan();
    const duplicate = await mira.agent
      .post(`/api/scenes/${scene.id}/shots`)
      .send({ ...SHOT, code: '4a' });
    expect(duplicate.status).toBe(409);
    expect(apiError(duplicate).message).toBe('Shot 4A already exists in this scene.');

    const other = await insertScene(database.db, project.id, { number: '5' });
    await mira.agent.post(`/api/scenes/${other.id}/shots`).send(SHOT).expect(201);
  });

  it('takes a deleted shot off the schedule', async () => {
    const { shot, day } = await plan();
    await scheduleShot(database.db, day.id, shot.id, 0);

    await mira.agent.delete(`/api/shots/${shot.id}`).expect(204);
    expect(await database.db.select().from(dayShots)).toEqual([]);
    expect(await database.db.select().from(shootDays)).toHaveLength(1);
  });
});

describe('access', () => {
  type Ids = Record<'project' | 'scene' | 'shot' | 'day', string>;
  /** Every endpoint that addresses planning data by ID, with a valid body. */
  const ENDPOINTS: ['get' | 'post' | 'put' | 'patch' | 'delete', (ids: Ids) => string, object?][] =
    [
      ['get', (ids) => `/api/projects/${ids.project}`],
      ['patch', (ids) => `/api/projects/${ids.project}`, { title: 'Taken over' }],
      ['delete', (ids) => `/api/projects/${ids.project}`],
      ['get', (ids) => `/api/projects/${ids.project}/scenes`],
      ['post', (ids) => `/api/projects/${ids.project}/scenes`, { ...SCENE, number: '99' }],
      ['patch', (ids) => `/api/scenes/${ids.scene}`, { number: '99' }],
      ['delete', (ids) => `/api/scenes/${ids.scene}`],
      ['post', (ids) => `/api/scenes/${ids.scene}/shots`, { ...SHOT, code: '99' }],
      ['patch', (ids) => `/api/shots/${ids.shot}`, { status: 'DONE' }],
      ['delete', (ids) => `/api/shots/${ids.shot}`],
      ['get', (ids) => `/api/projects/${ids.project}/days`],
      ['post', (ids) => `/api/projects/${ids.project}/days`, DAY],
      ['get', (ids) => `/api/days/${ids.day}`],
      ['get', (ids) => `/api/days/${ids.day}/conditions`],
      ['patch', (ids) => `/api/days/${ids.day}`, { locationLabel: 'Elsewhere' }],
      ['delete', (ids) => `/api/days/${ids.day}`],
      ['put', (ids) => `/api/days/${ids.day}/shots`, { shotIds: [] }],
    ];
  const named = ENDPOINTS.map(
    ([method, url, body]) =>
      [
        `${method.toUpperCase()} ${url({ project: ':project', scene: ':scene', shot: ':shot', day: ':day' })}`,
        method,
        url,
        body,
      ] as const,
  );

  /**
   * Reads all planning data.
   *
   * @returns Projects, scenes, shots, days and the schedule.
   */
  const snapshot = async () => [
    await database.db.select().from(projects),
    await database.db.select().from(scenes),
    await database.db.select().from(shots),
    await database.db.select().from(shootDays),
    await database.db.select().from(dayShots),
  ];

  it.each(named)(
    'T-OWN-02: %s of another user looks like a missing one',
    async (_name, method, url, body) => {
      const { project, scene, shot, day } = await plan();
      await scheduleShot(database.db, day.id, shot.id, 0);
      const before = await snapshot();
      const intruder = await registerUser(app);

      const foreign = await intruder.agent[method](
        url({ project: project.id, scene: scene.id, shot: shot.id, day: day.id }),
      ).send(body);
      const missing = await intruder.agent[method](
        url({ project: randomUUID(), scene: randomUUID(), shot: randomUUID(), day: randomUUID() }),
      ).send(body);

      expect(foreign.status).toBe(404);
      expect(missing.status).toBe(404);
      expect(foreign.body).toEqual(missing.body);
      expect(await snapshot()).toEqual(before);
    },
  );

  it.each(named)('%s with a malformed ID is 404', async (_name, method, url, body) => {
    const response = await mira.agent[method](
      url({ project: 'x', scene: "1'--", shot: '42', day: 'today' }),
    ).send(body);
    expect(response.status).toBe(404);
    expect(apiError(response).code).toBe('NOT_FOUND');
  });

  it.each(named)('%s without a login is 401', async (_name, method, url, body) => {
    const { project, scene, shot, day } = await plan();
    await scheduleShot(database.db, day.id, shot.id, 0);
    const before = await snapshot();
    await request(app)
      [method](url({ project: project.id, scene: scene.id, shot: shot.id, day: day.id }))
      .send(body)
      .expect(401);
    expect(await snapshot()).toEqual(before);
  });
});

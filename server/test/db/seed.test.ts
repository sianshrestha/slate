import {
  DEMO_LOGIN,
  projectSummarySchema,
  sceneWithShotsSchema,
  shootDaySummarySchema,
  shootDayWithShotsSchema,
} from '@slate/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { users } from '../../src/db/schema.js';
import { seedDemo } from '../../src/db/seed.js';
import { createTestApp } from '../helpers/app.js';
import { createTestDatabase, type TestDatabase } from '../helpers/database.js';
import { insertProject, insertUser } from '../helpers/factories.js';

const now = new Date('2027-01-18T12:00:00Z');
let database: TestDatabase;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(() => database.db.delete(users));

async function openDemo() {
  const agent = request.agent(createTestApp(database, { clock: () => now }));
  await agent.post('/api/auth/login').send(DEMO_LOGIN).expect(200);
  const projects = z
    .array(projectSummarySchema)
    .parse((await agent.get('/api/projects').expect(200)).body);
  return { agent, projects };
}

async function openDay() {
  const { agent, projects } = await openDemo();
  const list = await agent.get(`/api/projects/${projects[0]!.id}/days`).expect(200);
  const [day] = z.array(shootDaySummarySchema).parse(list.body);
  const response = await agent.get(`/api/days/${day!.id}`).expect(200);
  return shootDayWithShotsSchema.parse(response.body);
}

describe('seedDemo', () => {
  it('T-SEED-04 creates an account that can log in and see a planned day', async () => {
    expect(await seedDemo(database.db, { now })).toBe('2027-01-23');

    const { agent, projects } = await openDemo();
    expect(projects.map(({ title }) => title)).toEqual(['Last Train to Deutz']);
    const scenes = await agent.get(`/api/projects/${projects[0]!.id}/scenes`).expect(200);
    expect(z.array(sceneWithShotsSchema).parse(scenes.body)).toHaveLength(4);

    const day = await openDay();
    expect(day.shots.map(({ code }) => code).join(' ')).toBe('1A 1B 1C 2A 2B 2C 4A 4B 4C 3A 3B');
    expect(day.shots.every(({ status }) => status === 'PLANNED')).toBe(true);
  });

  it('T-SEED-05 restores the demo project and nothing else', async () => {
    await seedDemo(database.db, { now });
    const { agent, projects } = await openDemo();
    await agent.post('/api/projects').send({ title: 'My own film' }).expect(201);
    await agent.delete(`/api/projects/${projects[0]!.id}`).expect(204);
    const other = await insertUser(database.db);
    await insertProject(database.db, other.id);
    await database.db.update(users).set({ passwordHash: 'changed' });

    await seedDemo(database.db, { now });
    await seedDemo(database.db, { now });

    const titles = (await openDemo()).projects.map(({ title }) => title);
    expect(titles.sort()).toEqual(['Last Train to Deutz', 'My own film']);
    const rows = await database.db.query.projects.findMany();
    expect(rows.filter(({ ownerId }) => ownerId === other.id)).toHaveLength(1);
  });

  it('T-SEED-06 leaves an existing demo account alone when the container starts again', async () => {
    expect(await seedDemo(database.db, { now, ifMissing: true })).toBe('2027-01-23');
    const before = await openDay();
    const later = new Date('2027-02-18T12:00:00Z');
    expect(await seedDemo(database.db, { now: later, ifMissing: true })).toBeNull();
    expect(await openDay()).toEqual(before);
  });

  it('T-SEED-07 can plan a day that is under way', async () => {
    await seedDemo(database.db, { now, today: true });
    const day = await openDay();
    expect(day.date).toBe('2027-01-18');
    expect(day.shots.filter(({ status }) => status === 'DONE').map(({ code }) => code)).toEqual(
      '1A 1B 1C 2A 2B 2C'.split(' '),
    );
    expect(day.shots[5]!.doneAt).toBe('2027-01-18T11:55:00.000Z');
  });
});

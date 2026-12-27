import { dayConditionsSchema, type HourlyForecast } from '@slate/shared';
import type { Express } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { users, weatherCache } from '../../src/db/schema.js';
import type { ForecastRequest } from '../../src/integrations/openMeteo/forecast.js';
import { registerUser, type TestUser } from '../helpers/api.js';
import { createTestApp } from '../helpers/app.js';
import { buildHours } from '../helpers/conditions.js';
import { createTestDatabase, type TestDatabase } from '../helpers/database.js';
import {
  insertProject,
  insertScene,
  insertShootDay,
  insertShot,
  scheduleShot,
} from '../helpers/factories.js';

const MINUTE = 60_000;

let database: TestDatabase;
let app: Express;
let mira: TestUser;
let now: Date;
const load = vi.fn<(request: ForecastRequest) => Promise<HourlyForecast[]>>();

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());

beforeEach(async () => {
  await database.db.delete(users);
  await database.db.delete(weatherCache);
  now = new Date('2026-12-10T12:00:00Z');
  load.mockReset();
  load.mockResolvedValue(
    buildHours('2026-12-12T00:00:00Z', 96, { '2026-12-13T14:00': { rainProbability: 60 } }),
  );
  app = createTestApp(database, { forecasts: { load }, clock: () => now });
  mira = await registerUser(app);
});

/**
 * Inserts the scenario of the requirements: 4A, 4B and 4C from 15:20 to 16:50, sunset at 16:26.
 *
 * @param date - Shoot date.
 * @returns ID of the day and its project, and the shot IDs.
 */
async function deutz(date = '2026-12-13') {
  const project = await insertProject(database.db, mira.id);
  const scene = await insertScene(database.db, project.id);
  const day = await insertShootDay(database.db, project.id, { date, shootingStarts: '15:20' });
  const shotIds: string[] = [];
  for (const [position, code] of ['4A', '4B', '4C'].entries()) {
    const shot = await insertShot(database.db, scene.id, { code });
    await scheduleShot(database.db, day.id, shot.id, position);
    shotIds.push(shot.id);
  }
  return { projectId: project.id, dayId: day.id, shotIds };
}

/**
 * Requests the conditions of a day.
 *
 * @param dayId - The day.
 * @returns The validated answer.
 */
async function conditions(dayId: string) {
  const response = await mira.agent.get(`/api/days/${dayId}/conditions`).expect(200);
  return dayConditionsSchema.strict().parse(response.body);
}

describe('GET /api/days/:dayId/conditions', () => {
  it('checks the plan against light and weather', async () => {
    const { dayId, shotIds } = await deutz();
    const result = await conditions(dayId);
    expect(result.warnings).toEqual([
      {
        rule: 'DAYLIGHT',
        severity: 'error',
        shotIds: [shotIds[2]],
        message: 'Sc. 4 is EXT·DAY but 4C runs until 16:50; sunset is 16:26.',
      },
      {
        rule: 'RAIN',
        severity: 'warning',
        shotIds: [shotIds[0], shotIds[1]],
        message: '60% chance of rain 15:00–16:00 during 4A and 4B.',
      },
      {
        rule: 'GOLDEN_HOUR',
        severity: 'positive',
        shotIds,
        message: '4A, 4B and 4C in golden hour (15:26–16:26).',
      },
    ]);
    expect(result.forecast).toMatchObject({ status: 'fresh', fetchedAt: now.toISOString() });
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({
        latitude: 50.94,
        longitude: 6.98,
        from: '2026-12-12',
        to: '2026-12-15',
      }),
    );
  });

  it('T-OM-03: loads the forecast again only after 60 minutes', async () => {
    const { dayId } = await deutz();
    await conditions(dayId);
    now = new Date(+now + 59 * MINUTE);
    expect((await conditions(dayId)).forecast.fetchedAt).toBe('2026-12-10T12:00:00.000Z');
    expect(load).toHaveBeenCalledTimes(1);
    now = new Date(+now + MINUTE);
    expect((await conditions(dayId)).forecast.fetchedAt).toBe('2026-12-10T13:00:00.000Z');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('T-OM-02: uses the old forecast and says so when the service fails', async () => {
    const { dayId } = await deutz();
    await conditions(dayId);
    now = new Date(+now + 180 * MINUTE);
    load.mockRejectedValue(new Error('timeout'));
    const { forecast, warnings } = await conditions(dayId);
    expect(forecast).toMatchObject({ status: 'stale', fetchedAt: '2026-12-10T12:00:00.000Z' });
    expect(forecast.hours).toHaveLength(24);
    expect(warnings.map((warning) => warning.rule)).toEqual(
      expect.arrayContaining(['RAIN', 'FORECAST']),
    );
  });

  it('T-OM-01: still checks the light when there is no forecast', async () => {
    load.mockRejectedValue(new Error('status 500'));
    const { dayId } = await deutz();
    const { forecast, sun, warnings } = await conditions(dayId);
    expect(forecast).toEqual({
      status: 'unavailable',
      fetchedAt: null,
      availableFrom: null,
      hours: [],
    });
    expect(sun.sunset?.time).toBe('16:26');
    expect(warnings.map((warning) => warning.rule)).toEqual([
      'DAYLIGHT',
      'FORECAST',
      'GOLDEN_HOUR',
    ]);
  });

  it('waits a minute after a failure before it asks again', async () => {
    load.mockRejectedValueOnce(new Error('timeout'));
    const { dayId } = await deutz();
    await conditions(dayId);
    now = new Date(+now + MINUTE - 1);
    expect((await conditions(dayId)).forecast.status).toBe('unavailable');
    expect(load).toHaveBeenCalledTimes(1);
    now = new Date(+now + 1);
    expect((await conditions(dayId)).forecast.status).toBe('fresh');
  });

  it('T-R8-01: does not ask for dates beyond the forecast', async () => {
    const { dayId } = await deutz('2026-12-25'); // 15 days ahead
    const { forecast, sun } = await conditions(dayId);
    expect(forecast).toMatchObject({ status: 'not_yet_available', availableFrom: '2026-12-11' });
    expect(sun.sunset).not.toBeNull();
    expect(load).not.toHaveBeenCalled();

    now = new Date('2026-12-11T00:00:00Z');
    await conditions(dayId);
    // The request must not go past the last date the service accepts.
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-12-24', to: '2026-12-26' }),
    );
  });

  it('ignores a stored forecast it cannot read', async () => {
    const { dayId } = await deutz();
    await database.db.insert(weatherCache).values({
      latKey: 50.94,
      lonKey: 6.98,
      date: '2026-12-13',
      fetchedAt: now,
      payload: { format: 'old' },
    });
    expect((await conditions(dayId)).forecast.hours).toHaveLength(24);
    expect(load).toHaveBeenCalledOnce();
  });
});

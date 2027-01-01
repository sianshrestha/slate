/** Shoot days as the API returns them, and the places it finds. */
import {
  computeTimeline,
  type Place,
  type SceneWithShots,
  type ShootDay,
  type ShootDayWithShots,
  type Shot,
} from '@slate/shared';
import { http, HttpResponse } from 'msw';
import { api } from './api';
import { calm } from './conditions';
import { deutz } from './projects';
import { riverside } from './scenes';

const ID = '00000000-0000-4000-8000-0000000000';

/** 13 December in Cologne, from 09:00 with a planned wrap at 10:00. */
export const sunday: ShootDay = {
  id: `${ID}d1`,
  projectId: deutz.id,
  date: '2026-12-13',
  callTime: '08:00',
  shootingStarts: '09:00',
  plannedWrap: '10:00',
  locationLabel: 'Deutz station, main entrance',
  place: { name: 'Cologne', latitude: 50.94, longitude: 6.96, timezone: 'Europe/Berlin' },
};

export const cologne: Place = {
  name: 'Cologne',
  region: 'North Rhine-Westphalia',
  country: 'Germany',
  countryCode: 'DE',
  latitude: 50.93,
  longitude: 6.95,
  timezone: 'Europe/Berlin',
};

export const colognePlains: Place = {
  ...cologne,
  name: 'Cologne',
  region: 'Minnesota',
  country: 'United States',
  latitude: 44.77,
  longitude: -93.78,
  timezone: 'America/Chicago',
};

const [shotA, shotB] = riverside.shots as [
  SceneWithShots['shots'][number],
  SceneWithShots['shots'][number],
];

/** Scene 4 with three shots: 4A (30 min), 4B (15 min) and 4C (20 min), none of them scheduled. */
export const river: SceneWithShots = {
  ...riverside,
  shots: [
    { ...shotA, scheduledOn: null },
    shotB,
    { ...shotB, id: `${ID}4c`, code: '4C', size: 'CU', lensMm: 85, estMinutes: 20 },
  ],
};

/**
 * Lets the API keep the day {@link sunday} and the scene {@link river}, and record the changes.
 *
 * @param codes - Codes of the shots on the day at the start, in shooting order.
 * @returns The requests so far, e.g. `['PUT /days/…/shots', { shotIds: [] }]`.
 */
export function dayAnswer(...codes: string[]): [string, unknown][] {
  const calls: [string, unknown][] = [];
  let day: ShootDay | null = sunday;
  let ids = codes.map((code) => idOf(code));
  const marks = new Map<string, Partial<Shot>>();

  const withShots = (current: ShootDay): ShootDayWithShots => {
    const shots = ids.flatMap((id) => {
      const shot = river.shots.find((candidate) => candidate.id === id);
      return shot ? [{ ...shot, ...marks.get(id), scene: river }] : [];
    });
    return { ...current, shots, timeline: computeTimeline(current, shots) };
  };
  const notFound = () =>
    HttpResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Shoot day not found.' } },
      { status: 404 },
    );
  const record = async (request: Request) => {
    const text = await request.text();
    const body: unknown = text === '' ? undefined : JSON.parse(text);
    calls.push([`${request.method} ${new URL(request.url).pathname.slice(4)}`, body]);
    return body;
  };

  api.use(
    http.get('/api/projects/:id/scenes', () =>
      HttpResponse.json([
        {
          ...river,
          shots: river.shots.map((shot) => ({
            ...shot,
            scheduledOn: ids.includes(shot.id) ? { dayId: sunday.id, date: sunday.date } : null,
          })),
        },
      ]),
    ),
    http.get('/api/projects/:id/days', () =>
      HttpResponse.json(day ? [{ ...day, shotCount: ids.length }] : []),
    ),
    http.post('/api/projects/:id/days', async ({ request }) => {
      day = { ...sunday, ...((await record(request)) as Partial<ShootDay>) };
      return HttpResponse.json(day, { status: 201 });
    }),
    http.get('/api/days/:id', ({ params }) =>
      day && params.id === day.id ? HttpResponse.json(withShots(day)) : notFound(),
    ),
    http.get('/api/days/:id/conditions', () => HttpResponse.json(calm)),
    http.patch('/api/days/:id', async ({ request }) => {
      day = { ...sunday, ...((await record(request)) as Partial<ShootDay>) };
      return HttpResponse.json(day);
    }),
    http.patch('/api/shots/:id', async ({ request, params }) => {
      const { status } = (await record(request)) as Pick<Shot, 'status'>;
      const id = String(params.id);
      marks.set(id, { status, doneAt: status === 'DONE' ? new Date().toISOString() : null });
      const shot = river.shots.find((candidate) => candidate.id === id);
      return HttpResponse.json({ ...shot, ...marks.get(id) });
    }),
    http.delete('/api/days/:id', async ({ request }) => {
      await record(request);
      day = null;
      return new HttpResponse(null, { status: 204 });
    }),
    http.put('/api/days/:id/shots', async ({ request }) => {
      ids = ((await record(request)) as { shotIds: string[] }).shotIds;
      return HttpResponse.json(withShots(day ?? sunday));
    }),
  );
  return calls;
}

/**
 * Finds the ID of a shot of {@link river}.
 *
 * @param code - Its code.
 * @returns The ID.
 */
export function idOf(code: string): string {
  const shot = river.shots.find((candidate) => candidate.code === code);
  if (!shot) throw new Error(`No shot ${code}`);
  return shot.id;
}

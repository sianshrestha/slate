import {
  computeTimeline,
  createSceneSchema,
  createShootDaySchema,
  createShotSchema,
  toInstant,
  type ShootDayWithShots,
} from '@slate/shared';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  DEMO_SCENES,
  demoDayOn,
  demoDayUnderWay,
  planDemoDay,
  type DemoDay,
} from '../../src/db/demoProject.js';
import { dayConditions } from '../../src/domain/conditions.js';
import { buildHours } from '../helpers/conditions.js';

const MINUTE_MS = 60 * 1000;
const CODES = DEMO_SCENES.flatMap((scene) => scene.shots.map(({ code }) => code));

/**
 * Turns the demo project into a day as the shoot day service returns it.
 *
 * @param day - The planned day.
 * @param order - Codes of the shots in shooting order.
 * @returns The day with its shots and timeline.
 */
function toShootDay(day: DemoDay, order: string[] = CODES): ShootDayWithShots {
  const projectId = randomUUID();
  const all = DEMO_SCENES.flatMap(({ shots, ...values }) => {
    const scene = { id: randomUUID(), projectId, ...values, synopsis: values.synopsis ?? null };
    return shots.map((shot) => ({
      id: randomUUID(),
      sceneId: scene.id,
      ...createShotSchema.required().parse({ ...shot, status: 'PLANNED' }),
      doneAt: null,
      scene,
    }));
  });
  const shots = order.map((code) => all.find((shot) => shot.code === code)!);
  const { placeName: name, latitude, longitude, timezone, plannedWrap = null, ...rest } = day;
  const place = { name, latitude, longitude, timezone };
  const plan = { id: randomUUID(), projectId, ...rest, plannedWrap, place };
  return { ...plan, shots, timeline: computeTimeline(plan, shots) };
}

/**
 * Checks a day against the light, with calm and dry weather.
 *
 * @param day - The day.
 * @returns Every finding with the codes of its shots, such as `DAYLIGHT 4C`.
 */
function findings(day: ShootDayWithShots): string[] {
  const hours = buildHours(toInstant(day.date, '00:00', day.place.timezone).toISOString(), 30);
  const forecast = { status: 'fresh', fetchedAt: new Date(), availableFrom: null, hours } as const;
  return dayConditions(day, forecast).warnings.map(({ rule, shotIds }) => {
    const codes = day.shots.filter(({ id }) => shotIds.includes(id)).map(({ code }) => code);
    return [rule, ...codes].join(' ');
  });
}

describe('planDemoDay', () => {
  it.each([
    ['Monday', '2027-01-18T12:00:00Z', '2027-01-23'],
    ['Wednesday', '2027-01-20T12:00:00Z', '2027-01-23'],
    ['Thursday', '2027-01-21T12:00:00Z', '2027-01-30'],
    ['Saturday', '2027-01-23T12:00:00Z', '2027-01-30'],
    ['Wednesday evening in UTC, already Thursday in Cologne', '2027-01-20T23:30:00Z', '2027-01-30'],
  ])('T-SEED-01 picks the Saturday at least three days ahead: %s', (_case, now, expected) => {
    expect(planDemoDay(new Date(now)).date).toBe(expected);
  });
});

describe('demoDayOn', () => {
  it('T-SEED-02 has one conflict on every Saturday of a year, which an earlier scene 4 resolves', () => {
    const start = Date.parse('2027-01-02T00:00:00Z');
    const early = ['1A', '1B', '1C', '4A', '4B', '4C', '2A', '2B', '2C', '3A', '3B'];
    for (let week = 0; week < 52; week += 1) {
      const date = new Date(start + week * 7 * 24 * 60 * MINUTE_MS).toISOString().slice(0, 10);
      const day = demoDayOn(date);
      expect(day.date).toBe(date);

      const found = findings(toShootDay(day));
      expect(found.filter((text) => text.startsWith('GOLDEN')).join(), date).toContain('4A');
      expect(
        found.filter((text) => !text.startsWith('GOLDEN')),
        date,
      ).toEqual(['DAYLIGHT 4C']);
      const moved = findings(toShootDay(day, early));
      expect(
        moved.filter((text) => !text.startsWith('GOLDEN')),
        date,
      ).toEqual([]);
    }
  });

  it('plans the day of the example in the concept', () => {
    const day = toShootDay(demoDayOn('2026-12-13'));
    const first = day.timeline.entries[day.shots.findIndex(({ code }) => code === '4A')]!;
    expect(first.startTime).toBe('15:20');
    expect(day).toMatchObject({ callTime: '12:30', shootingStarts: '13:30', plannedWrap: '17:45' });
  });

  it('contains only what the forms of the app accept', () => {
    const { placeName: name, latitude, longitude, timezone, ...day } = demoDayOn('2027-01-23');
    createShootDaySchema.parse({ ...day, place: { name, latitude, longitude, timezone } });
    for (const { shots, ...scene } of DEMO_SCENES) {
      expect(createSceneSchema.parse(scene)).toEqual(scene);
      for (const shot of shots) expect(createShotSchema.parse(shot)).toEqual(shot);
    }
    expect(CODES).toHaveLength(11);
  });
});

describe('demoDayUnderWay', () => {
  it('T-SEED-03 is twelve minutes late, with the seventh shot running', () => {
    const now = new Date('2027-01-07T14:03:40Z');
    const { day, doneAt } = demoDayUnderWay(now);
    const { date, timeline } = toShootDay(day);
    expect(date).toBe('2027-01-07');
    expect(doneAt).toHaveLength(6);
    expect([...doneAt].sort((a, b) => +a - +b)).toEqual(doneAt);
    const last = doneAt.at(-1)!;
    expect((last.getTime() - Date.parse(timeline.entries[5]!.end)) / MINUTE_MS).toBe(12);
    expect(last.toISOString()).toBe('2027-01-07T13:58:00.000Z');
  });

  it('keeps call and start on one date shortly after midnight', () => {
    // Shooting started at 00:20, so an hour earlier would be the day before.
    const { day } = demoDayUnderWay(new Date('2027-01-07T01:27:00Z'));
    expect(day).toMatchObject({ date: '2027-01-07', callTime: '00:00', shootingStarts: '00:20' });
  });
});

/**
 * Builders for tests of light and weather.
 *
 * @packageDocumentation
 */
import {
  computeTimeline,
  type HourlyForecast,
  type SceneSetting,
  type ShootDayWithShots,
  type ShotStatus,
  type TimeOfDay,
} from '@slate/shared';
import { randomUUID } from 'node:crypto';
import { DEUTZ } from './factories.js';

/** A shot in short form. */
export interface ShotPlan {
  /** Code, also used to find the shot in warnings. */
  code: string;
  /** Duration; 30 minutes by default. */
  minutes?: number;
  /** Interior or exterior; exterior by default. */
  setting?: SceneSetting;
  /** Light the scene is written for; day by default. */
  timeOfDay?: TimeOfDay;
  /** Progress; planned by default. */
  status?: ShotStatus;
}

/**
 * Builds a shoot day in Köln-Deutz on 13 Dec 2026, when the sun sets at 16:26.
 *
 * @param shootingStarts - Start of the first shot, `HH:MM`.
 * @param plans - The shots in shooting order.
 * @param values - Fields of the day to override.
 * @returns The day as the shoot day service returns it.
 */
export function buildDay(
  shootingStarts: string,
  plans: ShotPlan[],
  values: Partial<ShootDayWithShots> = {},
): ShootDayWithShots {
  const projectId = randomUUID();
  const shots = plans.map((plan): ShootDayWithShots['shots'][number] => {
    const scene = {
      id: randomUUID(),
      projectId,
      number: plan.code.replace(/\D+$/, ''),
      setting: plan.setting ?? 'EXT',
      timeOfDay: plan.timeOfDay ?? 'DAY',
      locationName: 'Rheinboulevard',
      synopsis: null,
    } as const;
    return {
      id: randomUUID(),
      sceneId: scene.id,
      code: plan.code,
      size: 'WS',
      lensMm: null,
      movement: 'STATIC',
      estMinutes: plan.minutes ?? 30,
      notes: null,
      status: plan.status ?? 'PLANNED',
      doneAt: null,
      scene,
    };
  });
  const { placeName, latitude, longitude, timezone } = DEUTZ;
  const day = {
    id: randomUUID(),
    projectId,
    date: '2026-12-13',
    callTime: shootingStarts,
    shootingStarts,
    plannedWrap: null,
    locationLabel: 'Riverside',
    place: { name: placeName, latitude, longitude, timezone },
    ...values,
  };
  return { ...day, shots, timeline: computeTimeline(day, shots) };
}

/**
 * Builds a calm and dry forecast.
 *
 * @param from - First hour as an instant.
 * @param count - Number of hours.
 * @param changes - Values to override, by the hour's instant such as `2026-12-13T14:00`.
 * @returns The hours.
 */
export function buildHours(
  from: string,
  count: number,
  changes: Record<string, Partial<HourlyForecast>> = {},
): HourlyForecast[] {
  return Array.from({ length: count }, (_, index) => {
    const start = new Date(Date.parse(from) + index * 60 * 60 * 1000).toISOString();
    return {
      start,
      temperatureC: 8,
      rainProbability: 10,
      precipitationMm: 0,
      cloudCover: 40,
      windKmh: 12,
      gustsKmh: 25,
      ...changes[start.slice(0, 16)],
    };
  });
}

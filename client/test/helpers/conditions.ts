/** Light, weather and warnings as the API returns them. */
import type { DayConditions, Warning } from '@slate/shared';
import { http, HttpResponse } from 'msw';
import { api } from './api';

/**
 * A moment on 13 December in Cologne, where clocks are one hour ahead of UTC.
 *
 * @param time - Local time, from 01:00.
 * @returns The moment.
 */
const at = (time: string) => ({
  at: new Date(`2026-12-13T${time}:00+01:00`).toISOString(),
  time,
});
const midnight = { at: '2026-12-12T23:00:00.000Z', time: '00:00' };
const nextMidnight = { at: '2026-12-13T23:00:00.000Z', time: '00:00' };

/** A dry, calm day on which the check has found nothing. */
export const calm: DayConditions = {
  sun: {
    civilDawn: at('07:47'),
    sunrise: at('08:26'),
    goldenMorningEnd: at('09:22'),
    goldenEveningStart: at('15:31'),
    sunset: at('16:26'),
    civilDusk: at('17:06'),
  },
  light: [
    { phase: 'NIGHT', start: midnight, end: at('07:47') },
    { phase: 'BLUE', start: at('07:47'), end: at('08:26') },
    { phase: 'GOLDEN', start: at('08:26'), end: at('09:22') },
    { phase: 'DAY', start: at('09:22'), end: at('15:31') },
    { phase: 'GOLDEN', start: at('15:31'), end: at('16:26') },
    { phase: 'BLUE', start: at('16:26'), end: at('17:06') },
    { phase: 'NIGHT', start: at('17:06'), end: nextMidnight },
  ],
  forecast: {
    status: 'fresh',
    fetchedAt: '2026-12-12T18:00:00.000Z',
    availableFrom: null,
    hours: ['08', '09', '10', '17', '18'].map((hour) => ({
      start: at(`${hour}:00`).at,
      startTime: `${hour}:00`,
      temperatureC: 7.6,
      rainProbability: hour === '10' ? null : 20,
      precipitationMm: 0,
      cloudCover: 40,
      windKmh: 12,
      gustsKmh: 24.4,
    })),
  },
  warnings: [],
};

/**
 * Lets the API answer the conditions check.
 *
 * @param answers - The findings of each request in turn; the last ones are repeated.
 * @returns A function that tells how often the check was requested.
 */
export function conditionsAnswer(...answers: Warning[][]): () => number {
  let requests = 0;
  api.use(
    http.get('/api/days/:id/conditions', () => {
      const warnings = answers[Math.min(requests++, answers.length - 1)] ?? [];
      return HttpResponse.json({ ...calm, warnings });
    }),
  );
  return () => requests;
}

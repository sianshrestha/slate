import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { createForecastSource } from '../../src/integrations/openMeteo/forecast.js';

/** Recorded on 23 Dec 2026 for the last four days that can be requested. */
const RECORDED = readFileSync(
  new URL('../fixtures/open-meteo/forecast-last-days.json', import.meta.url),
  'utf8',
);
type Answer = { hourly: { time: string[] } & Record<string, (number | null)[]> };
const { hourly } = JSON.parse(RECORDED) as Answer;
const REQUEST = { latitude: 50.94, longitude: 6.98, from: '2027-01-04', to: '2027-01-07' };

const answer = (body: string, status = 200) =>
  vi.fn<typeof fetch>(() => Promise.resolve(new Response(body, { status })));
const load = (fetchFn: typeof fetch) =>
  createForecastSource('https://weather.test', fetchFn).load(REQUEST);

describe('forecast source', () => {
  it('takes rain and gusts from the entry that covers the hour', async () => {
    const [first] = await load(answer(RECORDED));
    expect(first).toEqual({
      start: '2027-01-04T00:00:00.000Z',
      temperatureC: hourly.temperature_2m![0],
      cloudCover: hourly.cloud_cover![0],
      windKmh: hourly.wind_speed_10m![0],
      // The service stamps these with the end of the hour.
      rainProbability: hourly.precipitation_probability![1],
      precipitationMm: hourly.precipitation![1],
      gustsKmh: hourly.wind_gusts_10m![1],
    });
  });

  it('leaves out hours without data and keeps hours without a chance of rain', async () => {
    const hours = await load(answer(RECORDED));
    expect(hourly.time).toHaveLength(96);
    expect(hours.at(-1)).toMatchObject({
      start: '2027-01-06T23:00:00.000Z',
      rainProbability: null,
    });
    expect(hours).toHaveLength(72);
  });

  it('asks the configured host for UTC hours, with a timeout', async () => {
    const fetchFn = answer(RECORDED);
    await load(fetchFn);
    const [url, init] = fetchFn.mock.calls[0]!;
    const { origin, pathname, searchParams } = url as URL;
    expect(origin + pathname).toBe('https://weather.test/v1/forecast');
    expect(Object.fromEntries(searchParams)).toMatchObject({
      latitude: '50.94',
      longitude: '6.98',
      start_date: '2027-01-04',
      end_date: '2027-01-07',
      timezone: 'UTC',
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ['an error', '{"error":true}', 500],
    ['an unexpected answer', '{"hourly":{}}', 200],
    ['something that is not JSON', '<html>', 200],
  ])('rejects %s', async (_case, body, status) => {
    await expect(load(answer(body, status))).rejects.toThrow();
  });
});

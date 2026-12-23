import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlaceSearch } from '../../src/integrations/openMeteo/places.js';

/** Recorded answer of the geocoding API for "Köln". */
const KOELN = readFileSync(
  new URL('../fixtures/open-meteo/places-koeln.json', import.meta.url),
  'utf8',
);
const MINUTE = 60_000;

let now: number;
const fetchFn = vi.fn<typeof fetch>();
const search = () => createPlaceSearch(() => new Date(now), fetchFn);

beforeEach(() => {
  now = Date.parse('2026-12-13T12:00:00Z');
  fetchFn.mockReset();
  fetchFn.mockImplementation(() => Promise.resolve(new Response(KOELN)));
});

describe('place search', () => {
  it('converts the answer to the format of Slate', async () => {
    const places = await search().search('Köln');
    expect(places[0]).toEqual({
      name: 'Cologne',
      region: 'North Rhine-Westphalia',
      country: 'Germany',
      countryCode: 'DE',
      latitude: 50.93333,
      longitude: 6.95,
      timezone: 'Europe/Berlin',
    });
  });

  it('calls the geocoding host with an encoded query and a timeout', async () => {
    await search().search('Köln & Umgebung');
    const [url, init] = fetchFn.mock.calls[0]!;
    expect((url as URL).origin).toBe('https://geocoding-api.open-meteo.com');
    expect((url as URL).searchParams.get('name')).toBe('Köln & Umgebung');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('returns an empty list when the answer has no results', async () => {
    fetchFn.mockResolvedValue(new Response('{"generationtime_ms":0.1}'));
    expect(await search().search('zzzz')).toEqual([]);
  });

  it('leaves out entries without a timezone', async () => {
    const results = [{ name: 'Nowhere', latitude: 1, longitude: 2 }];
    fetchFn.mockResolvedValue(new Response(JSON.stringify({ results })));
    expect(await search().search('Nowhere')).toEqual([]);
  });

  it('asks again only after 60 minutes, ignoring letter case', async () => {
    const places = search();
    await places.search('Köln');
    now += 59 * MINUTE;
    await places.search('KÖLN');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    now += MINUTE;
    await places.search('Köln');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('uses an old result when the service fails, and rejects without one', async () => {
    const places = search();
    const first = await places.search('Köln');
    now += 180 * MINUTE;
    fetchFn.mockResolvedValue(new Response('busy', { status: 500 }));
    expect(await places.search('Köln')).toEqual(first);
    await expect(places.search('Bonn')).rejects.toThrow('status 500');
  });

  it('keeps at most 500 queries', async () => {
    const places = search();
    for (let i = 0; i <= 500; i += 1) await places.search(`place ${i}`);
    fetchFn.mockClear();
    await places.search('place 500');
    expect(fetchFn).not.toHaveBeenCalled();
    await places.search('place 0');
    expect(fetchFn).toHaveBeenCalledOnce();
  });
});

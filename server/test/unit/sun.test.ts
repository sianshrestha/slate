import { localTime } from '@slate/shared';
import { describe, expect, it } from 'vitest';
import { sunCourse, sunEvents, type Observer } from '../../src/domain/sun.js';

const DEUTZ: Observer = { latitude: 50.9375, longitude: 6.975, timezone: 'Europe/Berlin' };
const TROMSO: Observer = { latitude: 69.65, longitude: 18.96, timezone: 'Europe/Oslo' };
const REYKJAVIK: Observer = {
  latitude: 64.15,
  longitude: -21.94,
  timezone: 'Atlantic/Reykjavik',
};
const AUCKLAND: Observer = {
  latitude: -36.85,
  longitude: 174.76,
  timezone: 'Pacific/Auckland',
};

/**
 * Lists the light of a UTC day.
 *
 * @param date - The UTC date.
 * @param observer - Where the sun is observed.
 * @returns The phases in order.
 */
function phases(date: string, observer: Observer) {
  const start = new Date(`${date}T00:00:00Z`);
  const end = new Date(+start + 24 * 60 * 60 * 1000);
  return sunCourse({ start, end }, observer)
    .bands.filter((band) => band.start < end && band.end > start)
    .map((band) => band.phase);
}

describe('sunEvents', () => {
  it.each([
    // T-SUN-01 and T-SUN-02, compared with published times.
    ['Köln in winter', DEUTZ, '2026-12-13', 'sunrise', '08:27', 2],
    ['Köln in winter', DEUTZ, '2026-12-13', 'goldenEveningStart', '15:27', 3],
    ['Köln in winter', DEUTZ, '2026-12-13', 'sunset', '16:26', 2],
    ['Köln in winter', DEUTZ, '2026-12-13', 'civilDusk', '17:06', 2],
    ['Köln in summer', DEUTZ, '2026-06-21', 'sunset', '21:50', 3],
    ['Auckland, a day ahead of UTC', AUCKLAND, '2026-12-13', 'sunset', '20:34', 3],
  ] as const)('%s: %#', (_place, observer, date, event, expected, tolerance) => {
    const at = sunEvents(date, observer)[event]!;
    const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const difference = minutes(localTime(at, observer.timezone)) - minutes(expected);
    expect(Math.abs(difference)).toBeLessThanOrEqual(tolerance);
  });

  it('returns full minutes', () => {
    expect(sunEvents('2026-12-13', DEUTZ).sunset!.getTime() % 60_000).toBe(0);
  });

  it('has no sunrise in polar night and in polar summer', () => {
    expect(sunEvents('2026-12-13', TROMSO).sunrise).toBeNull();
    expect(sunEvents('2026-06-21', TROMSO).sunset).toBeNull();
  });
});

describe('sunCourse', () => {
  it.each([
    ['a normal day', DEUTZ, '2026-12-13', 'NIGHT BLUE GOLDEN DAY GOLDEN BLUE NIGHT'],
    ['polar night with twilight at noon', TROMSO, '2026-12-13', 'NIGHT BLUE NIGHT'],
    ['the midnight sun', TROMSO, '2026-06-21', 'GOLDEN DAY GOLDEN'],
    ['a sun that never gets high', REYKJAVIK, '2026-12-21', 'NIGHT BLUE GOLDEN BLUE NIGHT'],
    ['a sunset after midnight', REYKJAVIK, '2026-06-21', 'GOLDEN BLUE GOLDEN DAY GOLDEN'],
  ])('describes %s', (_case, observer, date, expected) => {
    expect(phases(date, observer).join(' ')).toBe(expected);
  });

  it('leaves no gaps', () => {
    const start = new Date('2026-10-25T00:00:00Z');
    const { bands } = sunCourse({ start, end: start }, DEUTZ);
    for (const [index, band] of bands.slice(1).entries()) {
      expect(band.start).toEqual(bands[index]!.end);
    }
  });
});

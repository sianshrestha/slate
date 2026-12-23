import { describe, expect, it } from 'vitest';
import {
  createShootDaySchema,
  dayOrderSchema,
  MAX_SHOTS_PER_DAY,
  placeQuerySchema,
  updateShootDaySchema,
} from '../src/index.js';

const place = {
  name: 'Köln-Deutz',
  latitude: 50.9375,
  longitude: 6.975,
  timezone: 'Europe/Berlin',
};
const day = {
  date: '2026-12-13',
  callTime: '13:00',
  shootingStarts: '14:00',
  locationLabel: 'Rheinboulevard',
  place,
};

describe('shoot days', () => {
  it.each([
    [{}, true],
    [{ date: '2028-02-29' }, true],
    [{ date: '2026-02-29' }, false],
    [{ date: '13.12.2026' }, false],
    [{ callTime: '24:00', shootingStarts: '24:00' }, false],
    [{ callTime: '9:00' }, false],
    [{ shootingStarts: '13:00' }, true],
    [{ shootingStarts: '12:59' }, false],
    [{ plannedWrap: '02:00' }, true], // after midnight
    [{ plannedWrap: null }, true],
    [{ place: { ...place, latitude: 90.1 } }, false],
    [{ place: { ...place, timezone: 'Europe/Deutz' } }, false],
    [{ place: { ...place, timezone: '+01:00' } }, false],
  ])('%o: accepted = %s', (values, accepted) => {
    expect(createShootDaySchema.safeParse({ ...day, ...values }).success).toBe(accepted);
  });

  it('cannot change only a part of the place', () => {
    const patch = { place: { latitude: 1, longitude: 1 } };
    expect(updateShootDaySchema.safeParse(patch).success).toBe(false);
  });
});

describe('order of a day', () => {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const ids = (n: number) => Array.from({ length: n }, (_, i) => id(i));

  it.each([
    [[], true],
    [ids(MAX_SHOTS_PER_DAY), true],
    [ids(MAX_SHOTS_PER_DAY + 1), false],
    [[id(1), id(2), id(1)], false],
    [['4A'], false],
  ])('case %#: accepted = %s', (shotIds, accepted) => {
    expect(dayOrderSchema.safeParse({ shotIds }).success).toBe(accepted);
  });
});

describe('place query', () => {
  it('treats composed and decomposed umlauts alike', () => {
    expect(placeQuerySchema.parse({ q: ' Ko\u0308ln ' }).q).toBe('K\u00f6ln');
  });
});

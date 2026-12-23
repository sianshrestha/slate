import { describe, expect, it } from 'vitest';
import { addDays, localDate, localTime, toInstant } from '../src/index.js';

const BERLIN = 'Europe/Berlin';

describe('localDate and localTime', () => {
  it.each([
    ['2026-12-12T23:30:00Z', BERLIN, '2026-12-13', '00:30'],
    ['2026-12-12T23:30:00Z', 'UTC', '2026-12-12', '23:30'],
    ['2026-12-13T04:30:00Z', 'America/New_York', '2026-12-12', '23:30'],
    ['2026-06-21T22:30:00Z', BERLIN, '2026-06-22', '00:30'], // summer time
    ['2026-06-21T18:15:00Z', 'Asia/Kathmandu', '2026-06-22', '00:00'], // UTC+5:45
  ])('%s in %s is %s %s', (instant, timezone, date, time) => {
    expect(localDate(new Date(instant), timezone)).toBe(date);
    expect(localTime(new Date(instant), timezone)).toBe(time);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2028-03-01', -1, '2028-02-29'],
    ['2026-03-29', 1, '2026-03-30'], // clocks go forward in Berlin
  ])('%s %i is %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});

describe('toInstant', () => {
  it.each([
    ['winter', '2026-12-13', '14:00', BERLIN, '2026-12-13T13:00:00.000Z'],
    ['summer', '2026-06-21', '14:00', BERLIN, '2026-06-21T12:00:00.000Z'],
    ['west of UTC', '2026-12-13', '20:00', 'America/New_York', '2026-12-14T01:00:00.000Z'],
    ['far east', '2026-12-13', '08:00', 'Pacific/Auckland', '2026-12-12T19:00:00.000Z'],
    ['before the clocks go back', '2026-10-25', '01:59', BERLIN, '2026-10-24T23:59:00.000Z'],
    ['the hour that happens twice', '2026-10-25', '02:30', BERLIN, '2026-10-25T00:30:00.000Z'],
    ['after the clocks went back', '2026-10-25', '03:00', BERLIN, '2026-10-25T02:00:00.000Z'],
    ['before the clocks go forward', '2026-03-29', '01:59', BERLIN, '2026-03-29T00:59:00.000Z'],
    ['the skipped hour', '2026-03-29', '02:30', BERLIN, '2026-03-29T01:30:00.000Z'], // 03:30
    ['after the clocks went forward', '2026-03-29', '03:00', BERLIN, '2026-03-29T01:00:00.000Z'],
    [
      'a 30-minute change',
      '2026-04-05',
      '03:00',
      'Australia/Lord_Howe',
      '2026-04-04T16:30:00.000Z',
    ],
  ])('%s: %s %s in %s', (_case, date, time, timezone, expected) => {
    expect(toInstant(date, time, timezone).toISOString()).toBe(expected);
  });

  it('is the inverse of localDate and localTime for every hour of a year', () => {
    for (const timezone of [BERLIN, 'America/New_York', 'Pacific/Auckland']) {
      const wrong: string[] = [];
      for (let hour = 0; hour < 365 * 24; hour += 1) {
        const instant = new Date(Date.UTC(2026, 0, 1, hour));
        const result = toInstant(
          localDate(instant, timezone),
          localTime(instant, timezone),
          timezone,
        );
        // Only the second pass of the repeated hour maps to the first one.
        if (result.getTime() !== instant.getTime()) wrong.push(instant.toISOString());
      }
      expect(wrong).toHaveLength(1);
    }
  });
});

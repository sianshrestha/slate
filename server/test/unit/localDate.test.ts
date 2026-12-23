import { describe, expect, it } from 'vitest';
import { localDate } from '../../src/domain/localDate.js';

describe('localDate', () => {
  it.each([
    ['2026-12-12T23:30:00Z', 'Europe/Berlin', '2026-12-13'],
    ['2026-12-12T23:30:00Z', 'UTC', '2026-12-12'],
    ['2026-12-13T04:30:00Z', 'America/New_York', '2026-12-12'],
    ['2026-06-21T22:30:00Z', 'Europe/Berlin', '2026-06-22'], // summer time
  ])('%s in %s is %s', (instant, timezone, date) => {
    expect(localDate(new Date(instant), timezone)).toBe(date);
  });
});

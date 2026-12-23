import { describe, expect, it } from 'vitest';
import { computeTimeline, timelineSchema, type TimelineDay } from '../src/index.js';

const day = (values: Partial<TimelineDay> = {}): TimelineDay => ({
  date: '2026-12-13',
  shootingStarts: '09:00',
  plannedWrap: null,
  place: { timezone: 'Europe/Berlin' },
  ...values,
});
const shots = (...minutes: number[]) =>
  minutes.map((estMinutes, i) => ({
    id: `00000000-0000-4000-8000-00000000000${i}`,
    estMinutes,
  }));
const times = (...args: Parameters<typeof computeTimeline>) =>
  computeTimeline(...args).entries.map((entry) => `${entry.startTime}-${entry.endTime}`);

describe('computeTimeline', () => {
  it('T-TL-01: places the shots one after the other', () => {
    const timeline = computeTimeline(day(), shots(20, 15, 30));
    expect(timelineSchema.strict().parse(timeline)).toEqual(timeline);
    expect(times(day(), shots(20, 15, 30))).toEqual(['09:00-09:20', '09:20-09:35', '09:35-10:05']);
    expect(timeline).toMatchObject({
      wrap: '2026-12-13T09:05:00.000Z',
      wrapTime: '10:05',
      totalMinutes: 65,
      overrunMinutes: null,
    });
    expect(timeline.entries.map((entry) => entry.shotId)).toEqual(shots(1, 1, 1).map((s) => s.id));
  });

  it('T-TL-02: wraps an empty day when it starts', () => {
    expect(computeTimeline(day(), [])).toEqual({
      entries: [],
      wrap: '2026-12-13T08:00:00.000Z',
      wrapTime: '09:00',
      totalMinutes: 0,
      overrunMinutes: null,
    });
  });

  it('T-TL-03: counts real minutes when the clocks go back', () => {
    const night = day({ date: '2026-10-25', shootingStarts: '02:15' });
    expect(times(night, shots(30, 30, 60))).toEqual(['02:15-02:45', '02:45-02:15', '02:15-03:15']);
    const { entries } = computeTimeline(night, shots(30, 30, 60));
    expect(entries.map((entry) => entry.end)).toEqual([
      '2026-10-25T00:45:00.000Z',
      '2026-10-25T01:15:00.000Z',
      '2026-10-25T02:15:00.000Z',
    ]);
  });

  it('T-TL-04: skips the missing hour when the clocks go forward', () => {
    const night = day({ date: '2026-03-29', shootingStarts: '01:30' });
    expect(times(night, shots(30, 30))).toEqual(['01:30-03:00', '03:00-03:30']);
  });

  it('T-TL-05: continues after midnight', () => {
    const night = day({ shootingStarts: '23:30' });
    expect(times(night, shots(45, 45))).toEqual(['23:30-00:15', '00:15-01:00']);
    expect(computeTimeline(night, shots(45, 45)).wrap).toBe('2026-12-14T00:00:00.000Z');
  });

  it.each([
    ['late', { plannedWrap: '10:00' }, 5],
    ['on time', { plannedWrap: '10:05' }, 0],
    ['early', { plannedWrap: '11:00' }, -55],
    ['planned after midnight', { shootingStarts: '23:30', plannedWrap: '00:30' }, 5],
    [
      'planned after midnight at the end of a month',
      {
        date: '2026-12-31',
        shootingStarts: '23:30',
        plannedWrap: '00:30',
      },
      5,
    ],
    // From 23:30 to 03:00 are 4.5 real hours, because one hour happens twice.
    [
      'planned after the clocks go back',
      {
        date: '2026-10-24',
        shootingStarts: '23:30',
        plannedWrap: '03:00',
      },
      65 - 270,
    ],
  ])('T-TL-06: compares with the planned wrap: %s', (_case, values, overrun) => {
    expect(computeTimeline(day(values), shots(20, 15, 30)).overrunMinutes).toBe(overrun);
  });
});

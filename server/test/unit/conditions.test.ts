import { dayConditionsSchema, type HourlyForecast, type ShootDayWithShots } from '@slate/shared';
import { describe, expect, it } from 'vitest';
import { dayConditions, type Forecast } from '../../src/domain/conditions.js';
import { buildDay, buildHours, type ShotPlan } from '../helpers/conditions.js';

// 12 to 15 Dec 2026 in UTC, an hour behind Berlin.
const hoursWith = (changes?: Record<string, Partial<HourlyForecast>>) =>
  buildHours('2026-12-12T00:00:00Z', 96, changes);
const fresh = (hours = hoursWith()): Forecast => ({
  status: 'fresh',
  fetchedAt: new Date('2026-12-12T09:12:00Z'),
  availableFrom: null,
  hours,
});

/**
 * Checks a day and shortens the warnings for comparison.
 *
 * @param day - The day.
 * @param forecast - The forecast; calm and dry by default.
 * @returns Rule, severity, shot codes and message of each warning, without golden hours.
 */
function check(day: ShootDayWithShots, forecast = fresh()) {
  return dayConditions(day, forecast)
    .warnings.filter((warning) => warning.rule !== 'GOLDEN_HOUR')
    .map(({ rule, severity, shotIds, message }) => [
      rule,
      severity,
      shotIds.map((id) => day.shots.find((shot) => shot.id === id)?.code).join(' '),
      message,
    ]);
}

const POLAR = {
  place: { name: 'Tromsø', latitude: 69.65, longitude: 18.96, timezone: 'Europe/Oslo' },
};

describe('light', () => {
  it.each<[string, string, ShotPlan, [string, string, string] | null]>([
    [
      'T-R1-01: day shot past sunset',
      '16:20',
      { code: '4C' },
      ['DAYLIGHT', 'error', 'Sc. 4 is EXT·DAY but 4C runs until 16:50; sunset is 16:26.'],
    ],
    ['T-R1-02: interior after sunset', '20:00', { code: '1A', setting: 'INT' }, null],
    ['T-R1-03: day shot that ends at sunset', '15:56', { code: '4C' }, null],
    [
      'day shot before sunrise',
      '08:00',
      { code: '4A', minutes: 60 },
      ['DAYLIGHT', 'error', 'Sc. 4 is EXT·DAY but 4A starts at 08:00; sunrise is 08:27.'],
    ],
    ['day shot that starts at sunrise', '08:27', { code: '4A' }, null],
    [
      'day shot late in the evening',
      '22:00',
      { code: '4A' },
      ['DAYLIGHT', 'error', 'Sc. 4 is EXT·DAY but 4A runs until 22:30; sunset is 16:26.'],
    ],
    [
      'day shot early in the morning',
      '05:00',
      { code: '4A' },
      ['DAYLIGHT', 'error', 'Sc. 4 is EXT·DAY but 4A starts at 05:00; sunrise is 08:27.'],
    ],
    ['cut day shot past sunset', '20:00', { code: '4C', status: 'CUT' }, null],
    [
      'T-R2-01: night shot before dusk',
      '16:40',
      { code: '7A', timeOfDay: 'NIGHT' },
      [
        'NOT_DARK',
        'warning',
        'Sc. 7 is EXT·NIGHT but 7A starts at 16:40; it is not dark until 17:05.',
      ],
    ],
    ['night shot after dusk', '17:06', { code: '7A', timeOfDay: 'NIGHT' }, null],
    ['night shot before dawn', '05:00', { code: '7A', timeOfDay: 'NIGHT' }, null],
    ['night shot over midnight', '23:30', { code: '7A', timeOfDay: 'NIGHT', minutes: 120 }, null],
    [
      'night shot into the morning',
      '07:30',
      { code: '7A', timeOfDay: 'NIGHT' },
      [
        'NOT_DARK',
        'warning',
        'Sc. 7 is EXT·NIGHT but 7A runs until 08:00; it gets light at 07:47.',
      ],
    ],
    ['dusk shot at sunset', '16:10', { code: '5A', timeOfDay: 'DUSK' }, null],
    [
      'dusk shot in the afternoon',
      '14:00',
      { code: '5A', timeOfDay: 'DUSK' },
      ['TWILIGHT', 'warning', 'Sc. 5 is EXT·DUSK but 5A runs 14:00–14:30; sunset is 16:26.'],
    ],
    ['dawn shot at sunrise', '08:10', { code: '5A', timeOfDay: 'DAWN' }, null],
    [
      'dawn shot at sunset',
      '16:10',
      { code: '5A', timeOfDay: 'DAWN' },
      ['TWILIGHT', 'warning', 'Sc. 5 is EXT·DAWN but 5A runs 16:10–16:40; sunrise is 08:27.'],
    ],
  ])('%s', (_case, start, plan, expected) => {
    const result = check(buildDay(start, [plan]));
    expect(result).toEqual(expected ? [[expected[0], expected[1], plan.code, expected[2]]] : []);
  });

  it.each<[string, string, ShotPlan, string | null]>([
    ['day shot in polar night', '2026-12-13', { code: '4A' }, 'the sun does not rise'],
    [
      'night shot in polar summer',
      '2026-06-21',
      { code: '4A', timeOfDay: 'NIGHT' },
      'it does not get dark',
    ],
    [
      'dusk shot in polar summer',
      '2026-06-21',
      { code: '4A', timeOfDay: 'DUSK' },
      'the sun does not set',
    ],
    ['day shot at midnight in polar summer', '2026-06-21', { code: '4A' }, null],
  ])('%s', (_case, date, plan, problem) => {
    const start = problem ? '12:00' : '00:00';
    const messages = check(buildDay(start, [plan], { ...POLAR, date }), {
      ...fresh(buildHours(`${date}T00:00:00Z`, 48)),
      hours: buildHours(new Date(Date.parse(`${date}T00:00:00Z`) - 864e5).toISOString(), 96),
    }).map((warning) => warning[3]);
    expect(messages).toEqual(problem ? [expect.stringContaining(`but 4A ${problem}.`)] : []);
  });

  it('T-R6-01: names the shots in golden hour', () => {
    const day = buildDay('14:30', [{ code: '3A' }, { code: '4A' }, { code: '4B' }]);
    const golden = dayConditions(day, fresh()).warnings;
    expect(golden).toEqual([
      {
        rule: 'GOLDEN_HOUR',
        severity: 'positive',
        shotIds: [day.shots[1]!.id, day.shots[2]!.id],
        message: '4A and 4B in golden hour (15:26–16:26).',
      },
    ]);
  });
});

describe('weather', () => {
  // 12:00 to 14:00 in Berlin is 11:00 to 13:00 in UTC.
  const day = buildDay('12:00', [
    { code: '4A', minutes: 60 },
    { code: '4B' },
    { code: '4C' },
    { code: '9A', setting: 'INT', minutes: 60 },
  ]);

  it('T-R4-01: warns about rain, joining neighbouring hours', () => {
    const hours = hoursWith({
      '2026-12-13T11:00': { rainProbability: 60 },
      '2026-12-13T12:00': { rainProbability: 50 },
    });
    expect(check(day, fresh(hours))).toEqual([
      ['RAIN', 'warning', '4A 4B 4C', '60% chance of rain 12:00–14:00 during 4A, 4B and 4C.'],
    ]);
  });

  it('reports separate showers separately, only for the shots they hit', () => {
    const long = buildDay('10:00', [
      { code: '4A', minutes: 60 },
      { code: '4B', minutes: 120 },
    ]);
    const hours = hoursWith({
      '2026-12-13T09:00': { rainProbability: 70 },
      '2026-12-13T11:00': { rainProbability: 80 },
    });
    expect(check(long, fresh(hours)).map((warning) => warning[3])).toEqual([
      '70% chance of rain 10:00–11:00 during 4A.',
      '80% chance of rain 12:00–13:00 during 4B.',
    ]);
  });

  it.each([
    ['T-R4-02: 49% rain', { '2026-12-13T11:00': { rainProbability: 49 } }],
    ['rain before the first shot', { '2026-12-13T10:00': { rainProbability: 90 } }],
    ['rain during the interior', { '2026-12-13T13:00': { rainProbability: 90 } }],
    ['gusts of 39 km/h', { '2026-12-13T11:00': { gustsKmh: 39 } }],
  ])('ignores %s', (_case, changes) => {
    expect(check(day, fresh(hoursWith(changes)))).toEqual([]);
  });

  it('points out strong gusts', () => {
    const hours = hoursWith({ '2026-12-13T12:00': { gustsKmh: 45.4 } });
    expect(check(day, fresh(hours))).toEqual([
      [
        'WIND',
        'info',
        '4B 4C',
        'Gusts up to 45 km/h 13:00–14:00 during 4B and 4C: sound and drone risk.',
      ],
    ]);
  });
});

describe('plan and forecast', () => {
  it('warns when the day runs over the planned wrap', () => {
    const shots = [{ code: '1A', setting: 'INT', minutes: 65 }] as const;
    expect(check(buildDay('09:00', [...shots], { plannedWrap: '10:00' }))).toEqual([
      ['OVERRUN', 'warning', '', 'The day wraps at 10:05, 5 min after the planned 10:00.'],
    ]);
    expect(check(buildDay('09:00', [...shots], { plannedWrap: '10:05' }))).toEqual([]);
  });

  it.each<[string, Partial<Forecast>, string]>([
    [
      'not yet available',
      { status: 'not_yet_available', fetchedAt: null, availableFrom: '2026-11-29', hours: [] },
      'Forecast available from 29 Nov. Sun times are exact.',
    ],
    [
      'unavailable',
      { status: 'unavailable', fetchedAt: null, hours: [] },
      'The weather forecast could not be loaded. Sun times are exact.',
    ],
    [
      'stale',
      { status: 'stale' },
      'The forecast could not be updated. This one is from 12 Dec, 10:12.',
    ],
    [
      'stale and incomplete',
      { status: 'stale', hours: [] },
      'The forecast could not be updated. This one is from 12 Dec, 10:12. It does not cover all outdoor shots.',
    ],
    [
      'missing the chance of rain for the last hour',
      { hours: hoursWith({ '2026-12-13T12:00': { rainProbability: null } }) },
      'The forecast does not cover all outdoor shots yet.',
    ],
  ])('says so when the forecast is %s', (_case, values, message) => {
    const day = buildDay('12:00', [{ code: '4A', minutes: 90 }]);
    expect(check(day, { ...fresh(), ...values })).toEqual([['FORECAST', 'info', '', message]]);
  });
});

describe('dayConditions', () => {
  it('returns light and forecast from midnight to midnight', () => {
    const result = dayConditions(buildDay('12:00', [{ code: '4A' }]), fresh());
    expect(dayConditionsSchema.parse(result)).toEqual(result);
    expect(result.sun.sunset?.time).toBe('16:26');
    expect(result.light.map((band) => band.phase).join(' ')).toBe(
      'NIGHT BLUE GOLDEN DAY GOLDEN BLUE NIGHT',
    );
    expect(result.light[0]?.start).toEqual({ at: '2026-12-12T23:00:00.000Z', time: '00:00' });
    expect(result.light.at(-1)?.end).toEqual({ at: '2026-12-13T23:00:00.000Z', time: '00:00' });
    expect(result.forecast.hours).toHaveLength(24);
    expect(result.forecast.hours[0]?.startTime).toBe('00:00');
  });

  it('extends the period to a wrap after midnight', () => {
    const night = buildDay('23:00', [{ code: '7A', timeOfDay: 'NIGHT', minutes: 150 }]);
    const result = dayConditions(night, fresh());
    expect(result.light.at(-1)?.end.time).toBe('02:00');
    expect(result.forecast.hours).toHaveLength(26);
  });

  it('T-DST-01: has 25 hours when the clocks go back', () => {
    const day = buildDay('12:00', [{ code: '4A' }], { date: '2026-10-25' });
    const hours = buildHours('2026-10-24T00:00:00Z', 96);
    const { forecast } = dayConditions(day, fresh(hours));
    expect(forecast.hours).toHaveLength(25);
    expect(forecast.hours.filter((hour) => hour.startTime === '02:00')).toHaveLength(2);
  });
});

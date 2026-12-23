/**
 * The rules that compare a shooting plan with light and weather (R1 to R7 of the requirements).
 *
 * Pure functions and the only source of warnings (ADR-0011). Light and weather only matter for
 * exterior scenes, and no longer for shots that were cut.
 *
 * @packageDocumentation
 */
import { localTime, type HourlyForecast, type ScheduledShot, type Warning } from '@slate/shared';
import { contains, overlaps, type Interval } from './interval.js';
import type { SunCourse } from './sun.js';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/** A scene written for dawn or dusk is shot at most this long before or after the sun event. */
const TWILIGHT_MARGIN_MS = 30 * MINUTE_MS;
/** Chance of rain, in percent, from which a warning is given. */
const RAIN_PERCENT = 50;
/** Gusts, in km/h, from which sound recording and drones are at risk. */
const GUSTS_KMH = 40;

/** A shot with the time it is planned for. */
export interface PlannedShot extends Interval {
  /** The shot with its scene. */
  shot: ScheduledShot;
}

/**
 * Selects the shots that depend on light and weather.
 *
 * @param plan - All shots of the day.
 * @returns Exterior shots that were not cut.
 */
export function outdoorShots(plan: PlannedShot[]): PlannedShot[] {
  return plan.filter(({ shot }) => shot.scene.setting === 'EXT' && shot.status !== 'CUT');
}

/**
 * Compares each outdoor shot with the light its scene is written for (R1, R2, R3).
 *
 * @param outdoor - Outdoor shots.
 * @param sun - Course of the sun.
 * @param timezone - IANA timezone of the location.
 * @returns At most one warning per shot.
 */
export function lightWarnings(outdoor: PlannedShot[], sun: SunCourse, timezone: string): Warning[] {
  const time = (at: Date) => localTime(at, timezone);
  return outdoor.flatMap((planned) => {
    const { scene } = planned.shot;
    const warn = (rule: Warning['rule'], severity: Warning['severity'], problem: string) => ({
      rule,
      severity,
      shotIds: [planned.shot.id],
      message: `Sc. ${scene.number} is EXT·${scene.timeOfDay} but ${planned.shot.code} ${problem}.`,
    });

    if (scene.timeOfDay === 'DAY') {
      const problem = outsideDaylight(planned, sun.daylight, time);
      return problem ? [warn('DAYLIGHT', 'error', problem)] : [];
    }
    if (scene.timeOfDay === 'NIGHT') {
      const problem = notDark(planned, sun.notDark, time);
      return problem ? [warn('NOT_DARK', 'warning', problem)] : [];
    }
    const dawn = scene.timeOfDay === 'DAWN';
    const problem = outsideTwilight(planned, dawn ? sun.sunrises : sun.sunsets, dawn, time);
    return problem ? [warn('TWILIGHT', 'warning', problem)] : [];
  });
}

/**
 * Explains why a day shot is not completely in daylight.
 *
 * @param shot - The planned shot.
 * @param daylight - Periods of daylight.
 * @param time - Formats an instant as local time.
 * @returns The problem, or `null` if there is none.
 */
function outsideDaylight(
  shot: PlannedShot,
  daylight: Interval[],
  time: (at: Date) => string,
): string | null {
  if (daylight.some((day) => contains(day, shot))) return null;

  const tooLate = (sunset: Date) => `runs until ${time(shot.end)}; sunset is ${time(sunset)}`;
  const tooEarly = (sunrise: Date) => `starts at ${time(shot.start)}; sunrise is ${time(sunrise)}`;

  const partly = daylight.find((day) => overlaps(day, shot));
  if (partly) return shot.end > partly.end ? tooLate(partly.end) : tooEarly(partly.start);

  // Completely in the dark: name the sun event that is closer.
  const before = daylight.findLast((day) => day.end <= shot.start);
  const after = daylight.find((day) => day.start >= shot.end);
  if (before && (!after || +shot.start - +before.end <= +after.start - +shot.end)) {
    return tooLate(before.end);
  }
  return after ? tooEarly(after.start) : 'the sun does not rise';
}

/**
 * Explains why a night shot is not completely in the dark.
 *
 * @param shot - The planned shot.
 * @param light - Periods that are not dark.
 * @param time - Formats an instant as local time.
 * @returns The problem, or `null` if there is none.
 */
function notDark(shot: PlannedShot, light: Interval[], time: (at: Date) => string): string | null {
  const period = light.find((day) => overlaps(day, shot));
  if (!period) return null;
  if (shot.start < period.start) {
    return `runs until ${time(shot.end)}; it gets light at ${time(period.start)}`;
  }
  const nextDusk = period.end;
  // In northern summer it does not get dark for days or weeks.
  if (+nextDusk - +shot.start > 24 * HOUR_MS) return 'it does not get dark';
  return `starts at ${time(shot.start)}; it is not dark until ${time(nextDusk)}`;
}

/**
 * Explains why a dawn or dusk shot is not close enough to its sun event.
 *
 * @param shot - The planned shot.
 * @param events - Sunrises or sunsets.
 * @param dawn - `true` for sunrises.
 * @param time - Formats an instant as local time.
 * @returns The problem, or `null` if there is none.
 */
function outsideTwilight(
  shot: PlannedShot,
  events: Date[],
  dawn: boolean,
  time: (at: Date) => string,
): string | null {
  const distance = (event: Date) => Math.abs(+event - +shot.start);
  const [nearest] = [...events].sort((a, b) => distance(a) - distance(b));
  if (!nearest || distance(nearest) > 24 * HOUR_MS) {
    return dawn ? 'the sun does not rise' : 'the sun does not set';
  }
  const fits = events.some((event) =>
    contains(
      {
        start: new Date(+event - TWILIGHT_MARGIN_MS),
        end: new Date(+event + TWILIGHT_MARGIN_MS),
      },
      shot,
    ),
  );
  if (fits) return null;
  const name = dawn ? 'sunrise' : 'sunset';
  return `runs ${time(shot.start)}–${time(shot.end)}; ${name} is ${time(nearest)}`;
}

/**
 * Points out the shots that fall in golden hour (R6).
 *
 * @param outdoor - Outdoor shots.
 * @param sun - Course of the sun.
 * @param timezone - IANA timezone of the location.
 * @returns One entry per golden hour that is used.
 */
export function goldenHours(outdoor: PlannedShot[], sun: SunCourse, timezone: string): Warning[] {
  return sun.bands
    .filter((band) => band.phase === 'GOLDEN')
    .flatMap((band) => {
      const inside = outdoor.filter((shot) => overlaps(band, shot));
      if (inside.length === 0) return [];
      return {
        rule: 'GOLDEN_HOUR',
        severity: 'positive',
        shotIds: inside.map(({ shot }) => shot.id),
        message: `${codes(inside)} in golden hour (${range(band, timezone)}).`,
      };
    });
}

/**
 * Compares the outdoor shots with the forecast (R4, R5). Neighbouring hours are reported together.
 *
 * @param outdoor - Outdoor shots.
 * @param hours - Hourly forecast in ascending order.
 * @param timezone - IANA timezone of the location.
 * @returns Warnings about rain and gusts.
 */
export function weatherWarnings(
  outdoor: PlannedShot[],
  hours: HourlyForecast[],
  timezone: string,
): Warning[] {
  const affected = hours.filter((hour) =>
    outdoor.some((shot) => overlaps(hourInterval(hour), shot)),
  );
  const report = (
    value: (hour: HourlyForecast) => number,
    threshold: number,
    describe: (highest: number, when: string, shots: string) => Omit<Warning, 'shotIds'>,
  ) =>
    joinHours(affected.filter((hour) => value(hour) >= threshold)).map((group) => {
      const period = { start: hourInterval(group[0]).start, end: hourInterval(group.at(-1)!).end };
      const shots = outdoor.filter((shot) => overlaps(period, shot));
      const highest = Math.round(Math.max(...group.map(value)));
      return {
        ...describe(highest, range(period, timezone), codes(shots)),
        shotIds: shots.map(({ shot }) => shot.id),
      };
    });

  return [
    ...report(
      (hour) => hour.rainProbability ?? 0,
      RAIN_PERCENT,
      (percent, when, shots) => ({
        rule: 'RAIN',
        severity: 'warning',
        message: `${percent}% chance of rain ${when} during ${shots}.`,
      }),
    ),
    ...report(
      (hour) => hour.gustsKmh,
      GUSTS_KMH,
      (gusts, when, shots) => ({
        rule: 'WIND',
        severity: 'info',
        message: `Gusts up to ${gusts} km/h ${when} during ${shots}: sound and drone risk.`,
      }),
    ),
  ];
}

/**
 * Checks whether the forecast, including the chance of rain, covers every outdoor shot.
 *
 * @param outdoor - Outdoor shots.
 * @param hours - Hourly forecast.
 * @returns `false` if any part of a shot has no forecast.
 */
export function coversAll(outdoor: PlannedShot[], hours: HourlyForecast[]): boolean {
  const known = hours.filter((hour) => hour.rainProbability !== null).map(hourInterval);
  return outdoor.every((shot) => {
    const covered = known
      .filter((hour) => overlaps(hour, shot))
      .reduce(
        (sum, hour) => sum + Math.min(+hour.end, +shot.end) - Math.max(+hour.start, +shot.start),
        0,
      );
    return covered === +shot.end - +shot.start;
  });
}

/**
 * Reports a day that is planned longer than intended (R7).
 *
 * @param wrapTime - Estimated wrap, `HH:MM`.
 * @param plannedWrap - Planned wrap, `HH:MM`.
 * @param overrunMinutes - Minutes between the two; positive if the day runs over.
 * @returns A warning, or nothing if the day fits.
 */
export function overrunWarning(
  wrapTime: string,
  plannedWrap: string | null,
  overrunMinutes: number | null,
): Warning[] {
  if (plannedWrap === null || overrunMinutes === null || overrunMinutes <= 0) return [];
  return [
    {
      rule: 'OVERRUN',
      severity: 'warning',
      shotIds: [],
      message: `The day wraps at ${wrapTime}, ${overrunMinutes} min after the planned ${plannedWrap}.`,
    },
  ];
}

/**
 * Returns the period an hourly value describes.
 *
 * @param hour - The forecast hour.
 * @returns The period.
 */
function hourInterval(hour: HourlyForecast): Interval {
  const start = new Date(hour.start);
  return { start, end: new Date(+start + HOUR_MS) };
}

/**
 * Groups hours that follow each other directly.
 *
 * @param hours - Hours in ascending order.
 * @returns Groups of at least one hour.
 */
function joinHours(hours: HourlyForecast[]): [HourlyForecast, ...HourlyForecast[]][] {
  const groups: [HourlyForecast, ...HourlyForecast[]][] = [];
  for (const hour of hours) {
    const group = groups.at(-1);
    if (group && +hourInterval(group.at(-1)!).end === Date.parse(hour.start)) group.push(hour);
    else groups.push([hour]);
  }
  return groups;
}

/**
 * Formats a period as local time.
 *
 * @param period - The period.
 * @param timezone - IANA timezone.
 * @returns For example `15:00–16:00`.
 */
function range(period: Interval, timezone: string): string {
  return `${localTime(period.start, timezone)}–${localTime(period.end, timezone)}`;
}

/**
 * Names shots in a sentence.
 *
 * @param shots - At least one shot.
 * @returns For example `4A`, `4A and 4B`, or a number for more than three shots.
 */
function codes(shots: PlannedShot[]): string {
  if (shots.length > 3) return `${shots.length} shots`;
  const names = shots.map(({ shot }) => shot.code);
  const last = names.pop() ?? '';
  return names.length > 0 ? `${names.join(', ')} and ${last}` : last;
}

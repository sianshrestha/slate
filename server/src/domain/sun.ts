/**
 * Position of the sun over a shoot day. Computed locally, so it works for any date (ADR-0010).
 *
 * @packageDocumentation
 */
import { addDays, localDate, toInstant, type LightPhase } from '@slate/shared';
import * as SunCalc from 'suncalc';
import type { Interval } from './interval.js';

const MINUTE_MS = 60 * 1000;
const HALF_DAY_MS = 12 * 60 * MINUTE_MS;

/** Heights of the sun, in degrees, at which the light changes. */
const HORIZON = -0.833;
const GOLDEN = 6;
const TWILIGHT = -6;

/** Where the sun is observed. */
export interface Observer {
  /** Latitude in degrees. */
  latitude: number;
  /** Longitude in degrees. */
  longitude: number;
  /** IANA timezone. */
  timezone: string;
}

/** Sun events of one date; `null` where the event does not happen. */
export interface SunEvents {
  /** Sun reaches -6°: it gets light. */
  civilDawn: Date | null;
  /** Sun appears. */
  sunrise: Date | null;
  /** Sun rises above 6°. */
  goldenMorningEnd: Date | null;
  /** Sun sinks below 6°. */
  goldenEveningStart: Date | null;
  /** Sun disappears. */
  sunset: Date | null;
  /** Sun reaches -6°: it is dark. */
  civilDusk: Date | null;
}

/** The sun over a longer period. */
export interface SunCourse {
  /** Periods with the sun above the horizon. */
  daylight: Interval[];
  /** Periods in which it is not dark: daylight and civil twilight. */
  notDark: Interval[];
  /** All sunrises. */
  sunrises: Date[];
  /** All sunsets. */
  sunsets: Date[];
  /** The light without gaps. */
  bands: (Interval & { phase: LightPhase })[];
}

/**
 * Computes the sun events of a local date, to the full minute. Times are shown in minutes, so a
 * shot that ends "at sunset" must not count as too long because of a few hidden seconds.
 *
 * @param date - Local date, `YYYY-MM-DD`.
 * @param observer - Where the sun is observed.
 * @returns The events.
 */
export function sunEvents(date: string, observer: Observer): SunEvents {
  const times = solarDay(date, observer);
  return {
    civilDawn: toMinute(times.dawn),
    sunrise: toMinute(times.sunrise),
    goldenMorningEnd: toMinute(times.goldenHourEnd),
    goldenEveningStart: toMinute(times.goldenHour),
    sunset: toMinute(times.sunset),
    civilDusk: toMinute(times.dusk),
  };
}

/**
 * Follows the sun through a period, including the night before and after it.
 *
 * @param period - The period of interest.
 * @param observer - Where the sun is observed.
 * @returns The course of the sun, at least a day longer than the period on both sides.
 */
export function sunCourse(period: Interval, observer: Observer): SunCourse {
  const last = addDays(localDate(period.end, observer.timezone), 2);
  const daylight: Interval[] = [];
  const notDark: Interval[] = [];
  const high: Interval[] = [];
  const sunrises: Date[] = [];
  const sunsets: Date[] = [];

  let date = addDays(localDate(period.start, observer.timezone), -2);
  for (; date <= last; date = addDays(date, 1)) {
    const events = sunEvents(date, observer);
    const above = (angle: number, rise: Date | null, set: Date | null) =>
      timeAbove(date, observer, angle, rise, set);
    append(daylight, above(HORIZON, events.sunrise, events.sunset));
    append(notDark, above(TWILIGHT, events.civilDawn, events.civilDusk));
    append(high, above(GOLDEN, events.goldenMorningEnd, events.goldenEveningStart));
    if (events.sunrise) sunrises.push(events.sunrise);
    if (events.sunset) sunsets.push(events.sunset);
  }
  return { daylight, notDark, sunrises, sunsets, bands: toBands(high, daylight, notDark) };
}

/**
 * Asks suncalc for the solar day around local noon.
 *
 * @param date - Local date.
 * @param observer - Where the sun is observed.
 * @returns The times as suncalc returns them.
 */
function solarDay(date: string, observer: Observer): SunCalc.SunTimes {
  const noon = toInstant(date, '12:00', observer.timezone);
  return SunCalc.getTimes(noon, observer.latitude, observer.longitude);
}

/**
 * Finds the part of a solar day during which the sun is above an angle.
 *
 * @param date - Local date.
 * @param observer - Where the sun is observed.
 * @param angle - Height of the sun in degrees.
 * @param rise - When the sun rises above the angle, if it does.
 * @param set - When the sun sinks below the angle, if it does.
 * @returns The period, or `null` if the sun stays below the angle.
 */
function timeAbove(
  date: string,
  observer: Observer,
  angle: number,
  rise: Date | null,
  set: Date | null,
): Interval | null {
  if (rise && set) return { start: rise, end: set };

  const { solarNoon, nadir } = solarDay(date, observer);
  const height = (at: Date) =>
    SunCalc.getPosition(at, observer.latitude, observer.longitude).altitude;
  // Without any crossing, the angle is outside the range the sun moves through that day.
  const staysAbove = angle < (height(solarNoon) + height(nadir)) / 2;
  if (!rise && !set && !staysAbove) return null;
  return {
    start: rise ?? new Date(solarNoon.getTime() - HALF_DAY_MS),
    end: set ?? new Date(solarNoon.getTime() + HALF_DAY_MS),
  };
}

/**
 * Appends a period and joins it to the previous one if they touch, as in polar summer. Solar days
 * differ by a few seconds, so a gap of up to a minute counts as touching.
 *
 * @param list - Periods in ascending order; changed in place.
 * @param next - The next period, if any.
 */
function append(list: Interval[], next: Interval | null): void {
  if (!next) return;
  const previous = list.at(-1);
  if (previous && next.start.getTime() - previous.end.getTime() <= MINUTE_MS) {
    previous.end = next.end;
  } else {
    list.push({ ...next });
  }
}

/**
 * Splits time into periods with the same light.
 *
 * @param high - Sun above 6°.
 * @param daylight - Sun above the horizon.
 * @param notDark - Sun above -6°.
 * @returns The periods in ascending order, without gaps.
 */
function toBands(high: Interval[], daylight: Interval[], notDark: Interval[]): SunCourse['bands'] {
  const edges = [...high, ...daylight, ...notDark].flatMap(({ start, end }) => [+start, +end]);
  const cuts = [...new Set(edges)].sort((a, b) => a - b);
  const within = (list: Interval[], at: number) => list.some((i) => +i.start <= at && at < +i.end);

  const bands: SunCourse['bands'] = [];
  for (const [index, from] of cuts.entries()) {
    const to = cuts[index + 1];
    if (to === undefined) break;
    const phase = within(high, from)
      ? 'DAY'
      : within(daylight, from)
        ? 'GOLDEN'
        : within(notDark, from)
          ? 'BLUE'
          : 'NIGHT';
    bands.push({ phase, start: new Date(from), end: new Date(to) });
  }
  return bands;
}

/**
 * Rounds an instant to the nearest minute, as published sun tables do.
 *
 * @param instant - The instant, if any.
 * @returns The full minute.
 */
function toMinute(instant: Date | null): Date | null {
  return instant && new Date(Math.round(instant.getTime() / MINUTE_MS) * MINUTE_MS);
}

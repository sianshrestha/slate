/**
 * Combines the plan of a shoot day with sun and forecast.
 *
 * @packageDocumentation
 */
import {
  addDays,
  localTime,
  toInstant,
  type DayConditions,
  type ForecastStatus,
  type HourlyForecast,
  type Moment,
  type ShootDayWithShots,
  type Warning,
} from '@slate/shared';
import { overlaps, type Interval } from './interval.js';
import {
  coversAll,
  goldenHours,
  lightWarnings,
  outdoorShots,
  overrunWarning,
  weatherWarnings,
} from './rules.js';
import { sunCourse, sunEvents } from './sun.js';

const HOUR_MS = 60 * 60 * 1000;

/** The forecast for a day, or the reason why there is none. */
export interface Forecast {
  /** How far it can be trusted. */
  status: ForecastStatus;
  /** When it was loaded; `null` without data. */
  fetchedAt: Date | null;
  /** First date on which it can be loaded; only for `not_yet_available`. */
  availableFrom: string | null;
  /** The hours, in ascending order. */
  hours: HourlyForecast[];
}

/**
 * Checks a shoot day against light and weather.
 *
 * @param day - The day with its shots and timeline.
 * @param forecast - The forecast for the day.
 * @returns Sun times, light, forecast and warnings.
 */
export function dayConditions(day: ShootDayWithShots, forecast: Forecast): DayConditions {
  const { place, timeline } = day;
  const { timezone } = place;
  const moment = (at: Date): Moment => ({ at: at.toISOString(), time: localTime(at, timezone) });

  const period = shownPeriod(day);
  const sun = sunCourse(period, place);
  const events = sunEvents(day.date, place);
  const plan = day.shots.map((shot, index) => {
    const entry = timeline.entries[index]!;
    return { shot, start: new Date(entry.start), end: new Date(entry.end) };
  });
  const outdoor = outdoorShots(plan);

  return {
    sun: {
      civilDawn: events.civilDawn && moment(events.civilDawn),
      sunrise: events.sunrise && moment(events.sunrise),
      goldenMorningEnd: events.goldenMorningEnd && moment(events.goldenMorningEnd),
      goldenEveningStart: events.goldenEveningStart && moment(events.goldenEveningStart),
      sunset: events.sunset && moment(events.sunset),
      civilDusk: events.civilDusk && moment(events.civilDusk),
    },
    light: sun.bands
      .filter((band) => overlaps(band, period))
      .map(({ phase, start, end }) => ({
        phase,
        start: moment(start < period.start ? period.start : start),
        end: moment(end > period.end ? period.end : end),
      })),
    forecast: {
      status: forecast.status,
      fetchedAt: forecast.fetchedAt?.toISOString() ?? null,
      availableFrom: forecast.availableFrom,
      hours: forecast.hours.flatMap((hour) => {
        const start = new Date(hour.start);
        const shown = overlaps({ start, end: new Date(+start + HOUR_MS) }, period);
        return shown ? { ...hour, startTime: localTime(start, timezone) } : [];
      }),
    },
    warnings: [
      ...lightWarnings(outdoor, sun, timezone),
      ...overrunWarning(timeline.wrapTime, day.plannedWrap, timeline.overrunMinutes),
      ...weatherWarnings(outdoor, forecast.hours, timezone),
      ...forecastNotice(forecast, coversAll(outdoor, forecast.hours), timezone),
      ...goldenHours(outdoor, sun, timezone),
    ],
  };
}

/**
 * Chooses the period to show: the local date, extended to the full hour after a later wrap.
 *
 * @param day - The shoot day.
 * @returns The period.
 */
function shownPeriod(day: ShootDayWithShots): Interval {
  const midnight = (date: string) => toInstant(date, '00:00', day.place.timezone);
  const wrap = Math.ceil(Date.parse(day.timeline.wrap) / HOUR_MS) * HOUR_MS;
  return {
    start: midnight(day.date),
    end: new Date(Math.max(+midnight(addDays(day.date, 1)), wrap)),
  };
}

/**
 * Says so when the forecast is missing, old or incomplete (R8). A plan must never look safe only
 * because there was nothing to compare it with.
 *
 * @param forecast - The forecast.
 * @param complete - Whether it covers every outdoor shot.
 * @param timezone - IANA timezone of the location.
 * @returns At most one notice.
 */
function forecastNotice(forecast: Forecast, complete: boolean, timezone: string): Warning[] {
  const notice = (message: string): Warning[] => [
    { rule: 'FORECAST', severity: 'info', shotIds: [], message },
  ];
  if (forecast.status === 'not_yet_available' && forecast.availableFrom) {
    const from = shortDate(toInstant(forecast.availableFrom, '12:00', timezone), timezone);
    return notice(`Forecast available from ${from}. Sun times are exact.`);
  }
  if (!forecast.fetchedAt) {
    return notice('The weather forecast could not be loaded. Sun times are exact.');
  }
  const gap = complete ? '' : ' It does not cover all outdoor shots.';
  if (forecast.status === 'stale') {
    const loaded = `${shortDate(forecast.fetchedAt, timezone)}, ${localTime(forecast.fetchedAt, timezone)}`;
    return notice(`The forecast could not be updated. This one is from ${loaded}.${gap}`);
  }
  return complete ? [] : notice('The forecast does not cover all outdoor shots yet.');
}

/**
 * Formats a date for a message.
 *
 * @param at - An instant on that date.
 * @param timezone - IANA timezone.
 * @returns For example `27 Nov`.
 */
function shortDate(at: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: timezone,
  }).format(at);
}

/**
 * How far a shoot day has come, and whether it is ahead of the plan or behind it.
 *
 * @packageDocumentation
 */
import {
  localDate,
  localTime,
  toInstant,
  type ScheduledShot,
  type ShootDayWithShots,
} from '@slate/shared';
import { formatDay, formatMinutes } from '../../lib/format';

const MINUTE_MS = 60 * 1000;
/** Nobody shoots that long after the plan: the day is over, or the shots were ticked off later. */
const TOO_LATE_MINUTES = 12 * 60;

/** How the day compares with the plan. */
export interface Standing {
  /** Good, bad or neither. */
  variant: 'success' | 'warning' | 'neutral';
  /** In words, e.g. "12 min behind". */
  text: string;
}

/** State of a shoot day at one moment. */
export interface Progress {
  /** Number of shots that are done. */
  done: number;
  /** Number of shots that were cut. */
  cut: number;
  /** Number of shots to shoot; those that were cut do not count. */
  total: number;
  /** The first shot that is neither done nor cut, or `null` if none is left. */
  next: ScheduledShot | null;
  /** Comparison with the plan, or `null` if there is nothing to compare. */
  standing: Standing | null;
  /** When the day ends if the rest goes as planned, `HH:MM`; `null` if unknown or nothing is left. */
  wrapTime: string | null;
}

/**
 * Measures a shoot day.
 *
 * The shots that are done or cut stand for a point in the plan. The delay is the time between that
 * point and the moment the last shot was done. While the next shot is running, the delay only grows
 * once that shot takes longer than estimated; otherwise every shot would look late from its first
 * minute.
 *
 * @param day - The day with its shots and the plan.
 * @param now - The current time.
 * @returns The state.
 */
export function measure(day: ShootDayWithShots, now: Date): Progress {
  const { shots, timeline, place } = day;
  const next = shots.find(({ status }) => status === 'PLANNED') ?? null;
  const done = shots.filter(({ status }) => status === 'DONE').length;
  const cut = shots.filter(({ status }) => status === 'CUT').length;
  const progress = { done, cut, total: shots.length - cut, next };

  const start = toInstant(day.date, day.shootingStarts, place.timezone).getTime();
  const call = toInstant(day.date, day.callTime, place.timezone).getTime();
  // Shots done before the call belong to an earlier day and say nothing about this one.
  const doneToday = shots
    .map(({ doneAt }) => (doneAt === null ? 0 : Date.parse(doneAt)))
    .filter((time) => time >= call);

  if (doneToday.length === 0) {
    if (!next) return { ...progress, standing: null, wrapTime: null };
    if (now.getTime() < start) {
      const isToday = localDate(now, place.timezone) === day.date;
      const when = isToday ? day.shootingStarts : `${formatDay(day.date)}, ${day.shootingStarts}`;
      return {
        ...progress,
        standing: { variant: 'neutral', text: `Starts ${when}` },
        wrapTime: timeline.wrapTime,
      };
    }
  }

  const finishedMinutes = shots
    .filter(({ status }) => status !== 'PLANNED')
    .reduce((sum, { estMinutes }) => sum + estMinutes, 0);
  const reached = start + finishedMinutes * MINUTE_MS;
  const lastDone = doneToday.length > 0 ? Math.max(...doneToday) : start;
  const running = next ? now.getTime() - (reached + next.estMinutes * MINUTE_MS) : -Infinity;
  const delay = Math.trunc(Math.max(lastDone - reached, running) / MINUTE_MS);

  if (delay > TOO_LATE_MINUTES) {
    const standing: Standing | null = next ? { variant: 'neutral', text: 'Day is over' } : null;
    return { ...progress, standing, wrapTime: null };
  }
  return {
    ...progress,
    standing: compare(delay),
    wrapTime: next
      ? localTime(new Date(Date.parse(timeline.wrap) + delay * MINUTE_MS), place.timezone)
      : null,
  };
}

/**
 * Puts a delay into words.
 *
 * @param delay - Minutes behind the plan, negative if ahead of it.
 * @returns Words and their meaning.
 */
function compare(delay: number): Standing {
  if (delay === 0) return { variant: 'success', text: 'On time' };
  const text = formatMinutes(Math.abs(delay));
  return delay > 0
    ? { variant: 'warning', text: `${text} behind` }
    : { variant: 'success', text: `${text} ahead` };
}

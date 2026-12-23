/**
 * The shoot-day timeline: when each shot starts and ends, and when the day wraps.
 *
 * Pure and shared, so the browser can show new times while a shot is being dragged and the server
 * checks daylight and weather against exactly the same times.
 *
 * @packageDocumentation
 */
import { z } from 'zod';
import { localTime, toInstant } from './localTime.js';

const MINUTE_MS = 60 * 1000;

const time = z.string();

/** When one shot is planned. */
export const timelineEntrySchema = z.object({
  shotId: z.uuid(),
  /** Start as an instant, for calculations. */
  start: z.iso.datetime(),
  /** End as an instant; the next shot starts at the same moment. */
  end: z.iso.datetime(),
  /** Start as clocks at the location show it, `HH:MM`. */
  startTime: time,
  /** End as clocks at the location show it, `HH:MM`. */
  endTime: time,
});

/** The computed times of a shoot day. */
export const timelineSchema = z.object({
  /** One entry per shot, in shooting order. */
  entries: z.array(timelineEntrySchema),
  /** Estimated wrap as an instant: the end of the last shot, or the start of an empty day. */
  wrap: z.iso.datetime(),
  /** Estimated wrap as clocks at the location show it, `HH:MM`. */
  wrapTime: time,
  /** Minutes of all shots together. */
  totalMinutes: z.int().nonnegative(),
  /**
   * Minutes between the planned and the estimated wrap: positive if the day runs over, negative if
   * there is time left, `null` without a planned wrap.
   */
  overrunMinutes: z.int().nullable(),
});

/** When one shot is planned. */
export type TimelineEntry = z.infer<typeof timelineEntrySchema>;
/** The computed times of a shoot day. */
export type Timeline = z.infer<typeof timelineSchema>;

/** The parts of a shoot day the timeline depends on. */
export interface TimelineDay {
  /** Local date, `YYYY-MM-DD`. */
  date: string;
  /** Start of the first shot, `HH:MM`. */
  shootingStarts: string;
  /** Planned end, `HH:MM`; earlier than the start means after midnight (ADR-0027). */
  plannedWrap: string | null;
  /** Where the day takes place. */
  place: {
    /** IANA timezone. */
    timezone: string;
  };
}

/** The parts of a shot the timeline depends on. */
export interface TimelineShot {
  /** The shot's ID. */
  id: string;
  /** Estimated duration in minutes, including the setup. */
  estMinutes: number;
}

/**
 * Computes the times of a shoot day. Shots follow each other without a gap. Durations are real
 * minutes, so the times stay right when the clocks change during a night shoot.
 *
 * Every scheduled shot counts, whatever its status: the timeline is the plan that on-set progress
 * is measured against, so it must not move while shots are ticked off.
 *
 * @param day - Date, times and timezone of the day.
 * @param shots - The day's shots in shooting order.
 * @returns The timeline.
 */
export function computeTimeline(day: TimelineDay, shots: readonly TimelineShot[]): Timeline {
  const { timezone } = day.place;
  const start = toInstant(day.date, day.shootingStarts, timezone);

  let cursor = start;
  const entries = shots.map(({ id, estMinutes }): TimelineEntry => {
    const from = cursor;
    cursor = new Date(from.getTime() + estMinutes * MINUTE_MS);
    return {
      shotId: id,
      start: from.toISOString(),
      end: cursor.toISOString(),
      startTime: localTime(from, timezone),
      endTime: localTime(cursor, timezone),
    };
  });

  const planned = plannedWrapInstant(day);
  return {
    entries,
    wrap: cursor.toISOString(),
    wrapTime: localTime(cursor, timezone),
    totalMinutes: (cursor.getTime() - start.getTime()) / MINUTE_MS,
    overrunMinutes: planned && (cursor.getTime() - planned.getTime()) / MINUTE_MS,
  };
}

/**
 * Finds the instant of the planned wrap.
 *
 * @param day - The shoot day.
 * @returns The instant, or `null` if no wrap is planned.
 */
function plannedWrapInstant(day: TimelineDay): Date | null {
  if (day.plannedWrap === null) return null;
  const date = day.plannedWrap < day.shootingStarts ? nextDate(day.date) : day.date;
  return toInstant(date, day.plannedWrap, day.place.timezone);
}

/**
 * Returns the following calendar date.
 *
 * @param date - `YYYY-MM-DD`.
 * @returns The next date.
 */
function nextDate(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/**
 * Positions on the sun band.
 *
 * @packageDocumentation
 */
import type { DayConditions, TimelineEntry } from '@slate/shared';

const MARGIN_MS = 30 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** A period in milliseconds. */
export interface Period {
  /** Start. */
  start: number;
  /** End. */
  end: number;
}

/**
 * Chooses the part of the day the band shows: from dawn or the first shot to dusk or the wrap,
 * whichever is wider. The rest of the night would only make the shots smaller.
 *
 * @param conditions - Light of the day.
 * @param entries - Times of the shots.
 * @returns The period; the whole day where there is no dawn or dusk.
 */
export function shownPeriod(conditions: DayConditions, entries: TimelineEntry[]): Period {
  const { light, sun } = conditions;
  const whole = {
    start: Date.parse(light[0]?.start.at ?? ''),
    end: Date.parse(light.at(-1)?.end.at ?? ''),
  };
  if (!sun.civilDawn || !sun.civilDusk) return whole;
  const first = entries[0];
  const last = entries.at(-1);
  const start = Math.min(Date.parse(sun.civilDawn.at), first ? Date.parse(first.start) : Infinity);
  const end = Math.max(Date.parse(sun.civilDusk.at), last ? Date.parse(last.end) : -Infinity);
  return {
    start: Math.max(whole.start, start - MARGIN_MS),
    end: Math.min(whole.end, end + MARGIN_MS),
  };
}

/**
 * Places a period on the band.
 *
 * @param shown - The part of the day the band shows.
 * @param start - Start of the period, as an instant.
 * @param end - End of the period, as an instant.
 * @returns Left edge and width in percent, or `null` if it lies outside.
 */
export function placeOn(
  shown: Period,
  start: string,
  end: string,
): { left: number; width: number } | null {
  const from = Math.max(shown.start, Date.parse(start));
  const to = Math.min(shown.end, Date.parse(end));
  if (to <= from) return null;
  const percent = (ms: number) => (ms / (shown.end - shown.start)) * 100;
  return { left: percent(from - shown.start), width: percent(to - from) };
}

/**
 * Picks the forecast for the hours of the shoot, or from dawn to dusk while nothing is planned.
 *
 * @param conditions - Forecast and light of the day.
 * @param entries - Times of the shots.
 * @returns The hours in ascending order.
 */
export function shootHours(
  conditions: DayConditions,
  entries: TimelineEntry[],
): DayConditions['forecast']['hours'] {
  const first = entries[0];
  const last = entries.at(-1);
  const period =
    first && last
      ? { start: Date.parse(first.start), end: Date.parse(last.end) }
      : shownPeriod(conditions, entries);
  return conditions.forecast.hours.filter(({ start }) =>
    placeOn(period, start, new Date(Date.parse(start) + HOUR_MS).toISOString()),
  );
}

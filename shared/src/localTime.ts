/**
 * Conversion between instants and the wall clock of a timezone.
 *
 * Built on `Intl`, which knows the clock changes of every timezone, so no date library is needed.
 *
 * @packageDocumentation
 */
const DAY_MS = 24 * 60 * 60 * 1000;

const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Reads the wall clock of a timezone.
 *
 * @param instant - The instant.
 * @param timezone - IANA timezone.
 * @returns Local date and time as `YYYY-MM-DDTHH:MM:SS`.
 */
function wallClock(instant: Date, timezone: string): string {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timezone, formatter);
  }
  const parts = new Map(formatter.formatToParts(instant).map((part) => [part.type, part.value]));
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? '';
  const date = `${read('year').padStart(4, '0')}-${read('month')}-${read('day')}`;
  return `${date}T${read('hour')}:${read('minute')}:${read('second')}`;
}

/**
 * Returns the calendar date at an instant as people in a timezone see it.
 *
 * @param instant - The instant.
 * @param timezone - IANA timezone.
 * @returns The date as `YYYY-MM-DD`.
 */
export function localDate(instant: Date, timezone: string): string {
  return wallClock(instant, timezone).slice(0, 10);
}

/**
 * Returns the time at an instant as clocks in a timezone show it.
 *
 * @param instant - The instant.
 * @param timezone - IANA timezone.
 * @returns The time as `HH:MM`.
 */
export function localTime(instant: Date, timezone: string): string {
  return wallClock(instant, timezone).slice(11, 16);
}

/**
 * Finds the instant at which clocks in a timezone show a date and time.
 *
 * Two times a year this has no simple answer. When clocks go back, an hour happens twice: the first
 * one is used. When clocks go forward, an hour is skipped: a time inside it moves forward by the
 * length of the gap, so 02:30 becomes 03:30.
 *
 * @param date - Local date, `YYYY-MM-DD`.
 * @param time - Local time, `HH:MM`.
 * @param timezone - IANA timezone.
 * @returns The instant.
 */
export function toInstant(date: string, time: string, timezone: string): Date {
  const wanted = `${date}T${time}:00`;
  const asUtc = Date.parse(`${wanted}Z`);
  /**
   * Interprets the wanted time with the UTC offset that applies around another moment.
   *
   * @param near - The moment, in milliseconds.
   * @returns The resulting instant.
   */
  const withOffsetAt = (near: number) => {
    const offset = Date.parse(`${wallClock(new Date(near), timezone)}Z`) - near;
    return new Date(asUtc - offset);
  };
  // A day earlier and later lie safely on both sides of a clock change.
  const before = withOffsetAt(asUtc - DAY_MS);
  if (wallClock(before, timezone) === wanted) return before;
  const after = withOffsetAt(asUtc + DAY_MS);
  return wallClock(after, timezone) === wanted ? after : before;
}

/**
 * Moves a calendar date by whole days.
 *
 * @param date - `YYYY-MM-DD`.
 * @param days - Number of days, negative for earlier dates.
 * @returns The resulting date.
 */
export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

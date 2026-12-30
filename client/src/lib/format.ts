/**
 * Texts for dates and numbers.
 *
 * @packageDocumentation
 */
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  // A shoot day is a calendar date without a time, so the reader's timezone must not shift it.
  timeZone: 'UTC',
});

/**
 * Writes a date the way call sheets do.
 *
 * @param date - `YYYY-MM-DD`.
 * @returns For example "Sun 13 Dec".
 */
export function formatDay(date: string): string {
  // Some versions of the browser's data put a comma after the weekday.
  return dayFormat.format(new Date(`${date}T00:00:00Z`)).replace(',', '');
}

/**
 * Writes a number with its noun.
 *
 * @param count - The number.
 * @param noun - The noun in the singular; the plural adds an "s".
 * @returns For example "1 shot" or "11 shots".
 */
export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

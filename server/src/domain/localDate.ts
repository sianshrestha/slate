/**
 * Calendar dates in a timezone.
 *
 * @packageDocumentation
 */

/**
 * Returns the calendar date at an instant as people in a timezone see it.
 *
 * @param instant - The instant.
 * @param timezone - IANA timezone.
 * @returns The date as `YYYY-MM-DD`.
 */
export function localDate(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

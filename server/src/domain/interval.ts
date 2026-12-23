/**
 * Half-open periods of time.
 *
 * @packageDocumentation
 */

/** A period that includes its start but not its end. */
export interface Interval {
  /** First instant. */
  start: Date;
  /** First instant after the period. */
  end: Date;
}

/**
 * Checks whether two periods share any time.
 *
 * @param a - First period.
 * @param b - Second period.
 * @returns `true` if they overlap; touching ends do not count.
 */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Checks whether a period lies completely inside another.
 *
 * @param outer - The larger period.
 * @param inner - The period to look for.
 * @returns `true` if no part of `inner` is outside.
 */
export function contains(outer: Interval, inner: Interval): boolean {
  return outer.start <= inner.start && inner.end <= outer.end;
}

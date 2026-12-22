/**
 * Helpers for reading PostgreSQL errors.
 *
 * @packageDocumentation
 */

/**
 * Checks whether a query failed because it violated a specific unique constraint. Relying on the
 * constraint, rather than looking for a duplicate first, also holds when two requests race.
 *
 * @param error - The caught error. Drizzle wraps the driver's error in `cause`.
 * @param constraint - Name of the unique constraint.
 * @returns `true` if exactly this constraint was violated.
 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  if (!(error instanceof Error)) return false;
  const { code, constraint: violated } = (error.cause ?? error) as {
    code?: unknown;
    constraint?: unknown;
  };
  return code === '23505' && violated === constraint;
}

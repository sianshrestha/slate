/**
 * The demo account (ADR-0016).
 *
 * @packageDocumentation
 */

/**
 * Login of the demo account that `npm run db:seed` creates. Public on purpose: it is printed in
 * the README and on the login page, and only ever opens sample data on a local installation.
 */
export const DEMO_LOGIN = {
  email: 'demo@slate.test',
  password: 'last-train-to-deutz',
} as const;

/**
 * PostgreSQL store for login sessions.
 *
 * @packageDocumentation
 */
import connectPgSimple from 'connect-pg-simple';
import session, { type Store } from 'express-session';
import type pg from 'pg';
import type { Logger } from 'pino';

/**
 * Creates the session store on the `session` table, which the migrations create. Expired sessions
 * are deleted periodically.
 *
 * @param pool - Connection pool; only its `query` method is used.
 * @param logger - Receives errors of the periodic clean-up.
 * @returns The store for `express-session`.
 */
export function createSessionStore(pool: Pick<pg.Pool, 'query'>, logger: Logger): Store {
  const PgStore = connectPgSimple(session);
  return new PgStore({
    pool: pool as pg.Pool,
    errorLog: (...details: unknown[]) => logger.error({ details }, 'Session store error'),
  });
}

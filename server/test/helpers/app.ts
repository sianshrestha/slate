/**
 * The real application on an in-process database, for API tests.
 *
 * @packageDocumentation
 */
import type { Express } from 'express';
import { pino } from 'pino';
import type pg from 'pg';
import { createApp, type AppDependencies } from '../../src/app.js';
import { createSessionStore } from '../../src/db/sessionStore.js';
import type { TestDatabase } from './database.js';

/** Signs cookies in tests. */
const TEST_SECRET = 'test-secret-that-is-long-enough-for-anything';

/**
 * Creates the application with the production session store. Every app has its own rate-limit
 * counters, so create one per test.
 *
 * @param database - Test database, also used for the sessions.
 * @param overrides - Dependencies a test controls. By default the place search and the
 * forecast fail, so no test can reach the internet by accident.
 * @returns The Express app for Supertest.
 */
export function createTestApp(
  database: TestDatabase,
  overrides: Partial<
    Pick<AppDependencies, 'places' | 'forecasts' | 'clock' | 'clientDirectory'>
  > = {},
): Express {
  const { db, client } = database;
  const logger = pino({ level: 'silent' });
  const pool = {
    query: (text: string, values: unknown[]) => client.query(text, values),
  } as unknown as Pick<pg.Pool, 'query'>;
  return createApp({
    db,
    sessionStore: createSessionStore(pool, logger),
    sessionSecret: TEST_SECRET,
    places: { search: () => Promise.reject(new Error('No place search in this test')) },
    forecasts: { load: () => Promise.reject(new Error('No forecast in this test')) },
    clock: () => new Date(),
    logger,
    ...overrides,
  });
}

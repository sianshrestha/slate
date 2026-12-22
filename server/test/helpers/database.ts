/**
 * In-process test database: real PostgreSQL (PGlite, compiled to WebAssembly) with the same
 * migrations the server uses. Needs no database server, no Docker and no network.
 *
 * @packageDocumentation
 */
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Database } from '../../src/db/client.js';
import { MIGRATIONS_FOLDER } from '../../src/db/migrate.js';
import * as schema from '../../src/db/schema.js';

/** A migrated, empty test database. */
export interface TestDatabase {
  /** Drizzle database, typed like the production one. */
  db: Database;
  /** Raw PGlite client, for SQL the tests run directly (e.g. `SET TIME ZONE`). */
  client: PGlite;
  /** Closes the in-memory database. */
  close: () => Promise<void>;
}

/**
 * Creates a fresh in-memory PostgreSQL database and applies all migrations.
 * Call once per test file (`beforeAll`) and close it in `afterAll`.
 *
 * @returns The migrated database and a function that closes it.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite({ extensions: { citext } });
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, client, close: () => client.close() };
}

/**
 * Runs a database operation that is expected to fail and returns the PostgreSQL error, so tests
 * can assert on its SQLSTATE `code` (e.g. `23505` unique violation) and `constraint` name.
 *
 * @param operation - The query that should be rejected by the database.
 * @returns The PostgreSQL error code and the violated constraint, if any.
 */
export async function pgError(
  operation: PromiseLike<unknown>,
): Promise<{ code?: string; constraint?: string }> {
  try {
    await operation;
  } catch (error: unknown) {
    // Drizzle wraps driver errors; the PostgreSQL details are on `cause`.
    const cause = (error as { cause?: unknown }).cause ?? error;
    const { code, constraint } = cause as { code?: string; constraint?: string };
    return { code, constraint };
  }
  throw new Error('Expected the database to reject the operation, but it succeeded.');
}

/**
 * Database connection for the running server (node-postgres pool + Drizzle).
 *
 * @packageDocumentation
 */
import type { ExtractTablesWithRelations } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema.js';

/** The database schema object, passed to Drizzle for typed queries. */
export type Schema = typeof schema;

/**
 * A Drizzle database with Slate's schema, independent of the driver. Repositories depend on this
 * type, so the server can use node-postgres while tests use in-process PGlite.
 */
export type Database = PgDatabase<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;

/** An open connection: the Drizzle database plus the pool behind it, for shutting down. */
export interface DatabaseConnection {
  /** Typed Drizzle database (node-postgres driver; usable wherever a {@link Database} is expected). */
  db: NodePgDatabase<Schema>;
  /** Underlying connection pool; call `pool.end()` on shutdown. */
  pool: pg.Pool;
}

/**
 * Opens a PostgreSQL connection pool and wraps it in Drizzle.
 *
 * @param connectionString - A `postgres://` URL, normally `DATABASE_URL`.
 * @returns The Drizzle database and its pool.
 */
export function connectDatabase(connectionString: string): DatabaseConnection {
  const pool = new pg.Pool({ connectionString });
  return { db: drizzle({ client: pool, schema }), pool };
}

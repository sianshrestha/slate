/**
 * Applies pending migrations to the database in `DATABASE_URL`: `npm run db:migrate`.
 *
 * @packageDocumentation
 */
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { connectDatabase } from './client.js';

/** Folder with the generated SQL migrations, resolved relative to this file. */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL('./migrations', import.meta.url));

/**
 * Connects, applies every migration that has not run yet, and closes the connection.
 *
 * @param connectionString - A `postgres://` URL.
 */
export async function runMigrations(connectionString: string): Promise<void> {
  const { db, pool } = connectDatabase(connectionString);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await pool.end();
  }
}

// Run only when executed directly (not when imported). Compare URLs, not hand-built strings:
// paths with spaces are percent-encoded in `import.meta.url`.
const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    process.stderr.write('DATABASE_URL is not set (copy .env.example to .env).\n');
    process.exit(1);
  }
  await runMigrations(url);
  process.stdout.write('Migrations applied.\n');
}

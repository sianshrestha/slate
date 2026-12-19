/**
 * drizzle-kit configuration: generates SQL migrations from `src/db/schema.ts`.
 * Generating needs no database; `DATABASE_URL` is only read by commands that connect.
 */
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://slate:slate@localhost:5432/slate',
  },
  strict: true,
  verbose: true,
});

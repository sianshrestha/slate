/**
 * Vitest configuration for the monorepo. Each workspace is a test project; `npm test` runs all of
 * them in one process and `npm run test:coverage` writes one combined report to `coverage/`.
 * No test needs a database server or the internet: database tests use in-process PGlite.
 */
import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

/** Resolve `@slate/shared` to its TypeScript source (the `source` export condition), not `dist/`. */
const sourceFirst = ['source', ...defaultServerConditions];

export default defineConfig({
  resolve: { conditions: sourceFirst },
  ssr: { resolve: { conditions: sourceFirst } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'shared',
          root: './shared',
          environment: 'node',
          include: ['test/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'server',
          root: './server',
          environment: 'node',
          // Starting PGlite and migrating it can exceed the default 10 s on a busy machine.
          hookTimeout: 60_000,
          include: ['test/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'client',
          root: './client',
          environment: 'jsdom',
          setupFiles: ['test/setup.ts'],
          include: ['test/**/*.test.{ts,tsx}'],
        },
      },
    ],
    // Far above what any test needs alone. The default of 5 s fails on a busy machine.
    testTimeout: 30_000,
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['shared/src/**/*.ts', 'server/src/**/*.ts', 'client/src/**/*.{ts,tsx}'],
      exclude: ['**/migrations/**'],
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage',
      // The shared logic is what the warnings and the call sheet rely on.
      thresholds: { 'shared/src/**': { lines: 85 } },
    },
  },
});

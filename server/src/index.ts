/**
 * Entry point of `@slate/server`: reads the configuration, connects to PostgreSQL and listens.
 *
 * @packageDocumentation
 */
import { fileURLToPath } from 'node:url';
import { pino } from 'pino';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { connectDatabase } from './db/client.js';
import { createSessionStore } from './db/sessionStore.js';
import { createForecastSource } from './integrations/openMeteo/forecast.js';
import { createPlaceSearch } from './integrations/openMeteo/places.js';

/** The built client. In development, Vite serves the client instead. */
const CLIENT_DIRECTORY = fileURLToPath(new URL('../../client/dist', import.meta.url));

const logger = pino();
const clock = () => new Date();

try {
  const config = loadConfig(process.env);
  const { db, pool } = connectDatabase(config.databaseUrl);
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (error) => logger.error({ err: error }, 'Idle database connection failed'));

  const app = createApp({
    db,
    sessionStore: createSessionStore(pool, logger),
    sessionSecret: config.sessionSecret,
    places: createPlaceSearch(clock),
    forecasts: createForecastSource(config.openMeteoBaseUrl),
    clock,
    logger,
    ...(config.nodeEnv === 'production' && { clientDirectory: CLIENT_DIRECTORY }),
  });

  const server = app.listen(config.port, (error) => {
    if (error) {
      logger.fatal({ err: error }, 'Could not start the server');
      process.exit(1);
    }
    logger.info(`Slate listening on http://localhost:${config.port}`);
  });

  const shutDown = () => {
    server.close(() => void pool.end());
  };
  process.once('SIGINT', shutDown);
  process.once('SIGTERM', shutDown);
} catch (error: unknown) {
  logger.fatal(error instanceof Error ? error.message : 'Could not start the server');
  process.exitCode = 1;
}

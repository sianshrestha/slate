/**
 * Builds the Express application from its dependencies. Nothing here reads the environment or
 * opens a connection, so tests can create an app on an in-process database.
 *
 * @packageDocumentation
 */
import express, { type Express } from 'express';
import type { Store } from 'express-session';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { createAuthController } from './controllers/authController.js';
import { createConditionsController } from './controllers/conditionsController.js';
import { createPlaceController } from './controllers/placeController.js';
import { createProjectController } from './controllers/projectController.js';
import { createSceneController } from './controllers/sceneController.js';
import { createShootDayController } from './controllers/shootDayController.js';
import { createShotController } from './controllers/shotController.js';
import type { Database } from './db/client.js';
import { NotFoundError } from './errors.js';
import type { ForecastSource } from './integrations/openMeteo/forecast.js';
import type { PlaceSearch } from './integrations/openMeteo/places.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { sessionMiddleware } from './middleware/session.js';
import { webApp } from './middleware/webApp.js';
import { createProjectRepository } from './repositories/projectRepository.js';
import { createSceneRepository } from './repositories/sceneRepository.js';
import { createShootDayRepository } from './repositories/shootDayRepository.js';
import { createShotRepository } from './repositories/shotRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createWeatherCacheRepository } from './repositories/weatherCacheRepository.js';
import { authRoutes } from './routes/authRoutes.js';
import { plannerRoutes } from './routes/plannerRoutes.js';
import { createAuthService } from './services/authService.js';
import { createOwnership } from './services/ownership.js';
import { createConditionsService } from './services/conditionsService.js';
import { createForecastService } from './services/forecastService.js';
import { createPlaceService } from './services/placeService.js';
import { createProjectService } from './services/projectService.js';
import { createSceneService } from './services/sceneService.js';
import { createShootDayService } from './services/shootDayService.js';
import { createShotService } from './services/shotService.js';

/** Everything the application needs from outside. */
export interface AppDependencies {
  /** Database for all repositories. */
  db: Database;
  /** Where login sessions are kept. */
  sessionStore: Store;
  /** Key that signs session cookies. */
  sessionSecret: string;
  /** Finds places for the weather point of a shoot day. */
  places: PlaceSearch;
  /** Loads weather forecasts. */
  forecasts: ForecastSource;
  /** Returns the current time. */
  clock: () => Date;
  /** Application log. */
  logger: Logger;
  /** Folder with the built client to serve; without it, only the API is available. */
  clientDirectory?: string;
}

/**
 * Creates the application.
 *
 * @param deps - Database, session store and the other dependencies.
 * @returns The Express app, not yet listening.
 */
export function createApp(deps: AppDependencies): Express {
  const { db, sessionStore, sessionSecret, places, forecasts, clock, logger, clientDirectory } =
    deps;
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );
  app.use(
    pinoHttp({
      logger,
      // Log what was requested and how it ended, never headers (cookies) or bodies (passwords).
      serializers: {
        req: ({ id, method, url }: { id: unknown; method: string; url: string }) => ({
          id,
          method,
          url,
        }),
        res: ({ statusCode }: { statusCode: number }) => ({ statusCode }),
      },
    }),
  );

  const api = express.Router();
  api.use((_req, res, next) => {
    // Responses are private to the logged-in user.
    res.set('Cache-Control', 'no-store');
    next();
  });
  // JSON is the only accepted body format, which is part of the CSRF protection (ADR-0009).
  api.use(express.json({ limit: '100kb' }));
  api.use(sessionMiddleware(sessionSecret, sessionStore));

  api.use('/auth', authRoutes(createAuthController(createAuthService(createUserRepository(db)))));

  // Everything mounted below this line needs a login.
  api.use(requireAuth);

  const projects = createProjectRepository(db);
  const scenes = createSceneRepository(db);
  const shots = createShotRepository(db);
  const days = createShootDayRepository(db);
  const owned = createOwnership(projects, scenes, shots, days);
  const dayService = createShootDayService(days, owned);
  const forecastService = createForecastService(
    forecasts,
    createWeatherCacheRepository(db),
    clock,
    logger,
  );
  api.use(
    plannerRoutes({
      projects: createProjectController(createProjectService(projects, days, owned, clock)),
      scenes: createSceneController(createSceneService(scenes, shots, owned)),
      shots: createShotController(createShotService(shots, owned)),
      days: createShootDayController(dayService),
      conditions: createConditionsController(createConditionsService(dayService, forecastService)),
      places: createPlaceController(createPlaceService(places, logger)),
    }),
  );

  api.use(() => {
    throw new NotFoundError();
  });

  app.use('/api', api);
  if (clientDirectory !== undefined) app.use(webApp(clientDirectory));
  app.use(errorHandler(logger));
  return app;
}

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
import { createProjectController } from './controllers/projectController.js';
import { createSceneController } from './controllers/sceneController.js';
import { createShotController } from './controllers/shotController.js';
import type { Database } from './db/client.js';
import { NotFoundError } from './errors.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { sessionMiddleware } from './middleware/session.js';
import { createProjectRepository } from './repositories/projectRepository.js';
import { createSceneRepository } from './repositories/sceneRepository.js';
import { createShotRepository } from './repositories/shotRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { authRoutes } from './routes/authRoutes.js';
import { plannerRoutes } from './routes/plannerRoutes.js';
import { createAuthService } from './services/authService.js';
import { createOwnership } from './services/ownership.js';
import { createProjectService } from './services/projectService.js';
import { createSceneService } from './services/sceneService.js';
import { createShotService } from './services/shotService.js';

/** Everything the application needs from outside. */
export interface AppDependencies {
  /** Database for all repositories. */
  db: Database;
  /** Where login sessions are kept. */
  sessionStore: Store;
  /** Key that signs session cookies. */
  sessionSecret: string;
  /** Application log. */
  logger: Logger;
}

/**
 * Creates the application.
 *
 * @param deps - Database, session store, secret and logger.
 * @returns The Express app, not yet listening.
 */
export function createApp(deps: AppDependencies): Express {
  const { db, sessionStore, sessionSecret, logger } = deps;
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
  const owned = createOwnership(projects, scenes, shots);
  api.use(
    plannerRoutes(
      createProjectController(createProjectService(projects, owned)),
      createSceneController(createSceneService(scenes, shots, owned)),
      createShotController(createShotService(shots, owned)),
    ),
  );

  api.use(() => {
    throw new NotFoundError();
  });

  app.use('/api', api);
  app.use(errorHandler(logger));
  return app;
}

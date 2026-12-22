/**
 * Routes of `/api/auth`.
 *
 * @packageDocumentation
 */
import { loginSchema, registerSchema } from '@slate/shared';
import { Router } from 'express';
import type { AuthController } from '../controllers/authController.js';
import { loginRateLimit, registerRateLimit } from '../middleware/rateLimits.js';
import { validateBody } from '../middleware/validateBody.js';

/**
 * Creates the router. Bodies are validated before the rate limit, so a typo in a form does not use
 * up an attempt.
 *
 * @param controller - Request handlers.
 * @returns The router to mount at `/api/auth`.
 */
export function authRoutes(controller: AuthController): Router {
  const router = Router();
  router.post('/register', validateBody(registerSchema), registerRateLimit(), controller.register);
  router.post('/login', validateBody(loginSchema), loginRateLimit(), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', controller.me);
  return router;
}

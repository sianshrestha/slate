/**
 * HTTP side of `/api/auth`: reads the request, calls the service, manages the session.
 *
 * @packageDocumentation
 */
import type { LoginInput, RegisterInput, User } from '@slate/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/requireAuth.js';
import { endSession, startSession } from '../middleware/session.js';
import type { AuthService } from '../services/authService.js';

/** Request with a validated body of type `Body`. */
type BodyRequest<Body> = Request<Record<string, string>, unknown, Body>;

/** Handlers of the authentication endpoints. */
export interface AuthController {
  /** `POST /register`: creates the account and logs it in. */
  register: (req: BodyRequest<RegisterInput>, res: Response<User>) => Promise<void>;
  /** `POST /login`. */
  login: (req: BodyRequest<LoginInput>, res: Response<User>) => Promise<void>;
  /** `POST /logout`: succeeds even if nobody is logged in. */
  logout: (req: Request, res: Response) => Promise<void>;
  /** `GET /me`: the current user. */
  me: (req: Request, res: Response<User>) => Promise<void>;
}

/**
 * Creates the authentication controller.
 *
 * @param auth - Account service.
 * @returns The request handlers.
 */
export function createAuthController(auth: AuthService): AuthController {
  return {
    async register(req, res) {
      const user = await auth.register(req.body);
      await startSession(req as Request, user.id);
      res.status(201).json(user);
    },
    async login(req, res) {
      const user = await auth.login(req.body);
      await startSession(req as Request, user.id);
      res.json(user);
    },
    async logout(req, res) {
      await endSession(req, res);
      res.status(204).end();
    },
    async me(req, res) {
      res.json(await auth.getUser(currentUserId(req)));
    },
  };
}

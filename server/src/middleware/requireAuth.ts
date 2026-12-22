/**
 * Guard for endpoints that need a login.
 *
 * @packageDocumentation
 */
import type { Request, RequestHandler } from 'express';
import { UnauthenticatedError } from '../errors.js';

/**
 * Returns the ID of the logged-in user.
 *
 * @param req - The current request.
 * @returns The user's ID.
 * @throws {UnauthenticatedError} If nobody is logged in.
 */
export function currentUserId(req: Pick<Request, 'session'>): string {
  const { userId } = req.session;
  if (userId === undefined) throw new UnauthenticatedError();
  return userId;
}

/**
 * Rejects requests without a login with 401.
 *
 * @param req - The current request.
 * @param _res - Unused.
 * @param next - Continues to the endpoint.
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  currentUserId(req);
  next();
};

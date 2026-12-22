/**
 * Login sessions: a random ID in an httpOnly cookie, the data in PostgreSQL (ADR-0009).
 *
 * @packageDocumentation
 */
import { promisify } from 'node:util';
import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import session, { type Store } from 'express-session';

declare module 'express-session' {
  interface SessionData {
    /** ID of the logged-in user. */
    userId: string;
  }
}

/** Name of the session cookie. */
export const SESSION_COOKIE = 'slate.sid';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/** Attributes that must be the same when the cookie is set and when it is cleared. */
const COOKIE = { httpOnly: true, sameSite: 'lax', path: '/' } as const satisfies CookieOptions;

/**
 * Creates the session middleware.
 *
 * `secure: 'auto'` marks the cookie Secure whenever the request came over HTTPS. A fixed `true`
 * would make login impossible on `http://localhost`, where the production build is run with Docker.
 *
 * @param secret - Key that signs the cookie.
 * @param store - Where sessions are kept.
 * @returns Express middleware that provides `req.session`.
 */
export function sessionMiddleware(secret: string, store: Store): RequestHandler {
  return session({
    name: SESSION_COOKIE,
    secret,
    store,
    resave: false,
    // No cookie and no database row until someone logs in.
    saveUninitialized: false,
    cookie: { ...COOKIE, secure: 'auto', maxAge: SEVEN_DAYS_MS },
  });
}

/**
 * Logs a user in under a new session ID, so an ID planted before the login is worthless
 * (session fixation).
 *
 * @param req - The current request.
 * @param userId - The user to log in.
 */
export async function startSession(req: Request, userId: string): Promise<void> {
  await promisify<void>((done) => req.session.regenerate(done))();
  req.session.userId = userId;
}

/**
 * Deletes the session on the server and the cookie in the browser.
 *
 * @param req - The current request.
 * @param res - The response that clears the cookie.
 */
export async function endSession(req: Request, res: Response): Promise<void> {
  await promisify<void>((done) => req.session.destroy(done))();
  res.clearCookie(SESSION_COOKIE, COOKIE);
}

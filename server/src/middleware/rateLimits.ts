/**
 * Rate limits for the authentication endpoints, counted in memory per client IP address.
 *
 * @packageDocumentation
 */
import type { RequestHandler } from 'express';
import { rateLimit, type Options } from 'express-rate-limit';
import { RateLimitedError } from '../errors.js';

const COMMON = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new RateLimitedError()),
} satisfies Partial<Options>;

/**
 * Stops password guessing: after 5 failed logins within 15 minutes every further attempt gets 429,
 * even with the right password. Successful logins do not count.
 *
 * @returns Express middleware with its own counter.
 */
export function loginRateLimit(): RequestHandler {
  return rateLimit({
    ...COMMON,
    limit: 5,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
  });
}

/**
 * Stops mass sign-ups and probing for existing accounts: 20 registrations per 15 minutes.
 *
 * @returns Express middleware with its own counter.
 */
export function registerRateLimit(): RequestHandler {
  return rateLimit({ ...COMMON, limit: 20 });
}

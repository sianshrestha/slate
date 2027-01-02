/**
 * Turns every error into the API's error format.
 *
 * @packageDocumentation
 */
import type { ApiError } from '@slate/shared';
import type { ErrorRequestHandler } from 'express';
import type { Logger } from 'pino';
import { AppError } from '../errors.js';

/**
 * Creates the error handler; it must be the last middleware. Expected errors keep their status and
 * message. Anything else is logged and answered with a neutral 500, so internals never leak.
 *
 * @param logger - Receives unexpected errors.
 * @returns Express error middleware.
 */
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const { status, body } = toResponse(error);
    if (status >= 500) logger.error({ err: error, method: req.method, path: req.path }, 'Failed');
    res.status(status).json(body);
  };
}

/**
 * Maps an error to status and body.
 *
 * @param error - The caught error.
 * @returns HTTP status and response body.
 */
function toResponse(error: unknown): { status: number; body: ApiError } {
  if (error instanceof AppError) {
    const { status, code, message, details } = error;
    return { status, body: { error: { code, message, ...(details && { details }) } } };
  }
  if (error instanceof URIError) {
    // Express could not decode the address, e.g. `/projects/%E0`.
    const message = 'The address is not valid.';
    return { status: 400, body: { error: { code: 'BAD_REQUEST', message } } };
  }
  const status = bodyParserStatus(error);
  if (status !== undefined) {
    const message = status === 413 ? 'The request is too large.' : 'The request is not valid JSON.';
    return { status, body: { error: { code: 'BAD_REQUEST', message } } };
  }
  return {
    status: 500,
    body: { error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } },
  };
}

/**
 * Recognises errors of `express.json()`, which are the client's fault, not the server's.
 *
 * @param error - The caught error.
 * @returns The 4xx status, or `undefined` for any other error.
 */
function bodyParserStatus(error: unknown): number | undefined {
  if (!(error instanceof Error) || !('type' in error) || !('status' in error)) return undefined;
  const { status } = error;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

/**
 * Request body validation.
 *
 * @packageDocumentation
 */
import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { ValidationError } from '../errors.js';

/**
 * Creates middleware that checks the JSON body and replaces it with the parsed value, so the
 * controller only sees known fields. Invalid bodies are answered with 400 and the problem fields.
 *
 * @param schema - Schema the body must match.
 * @returns Express middleware.
 */
export function validateBody(schema: z.ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      throw new ValidationError(
        result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
      );
    }
    req.body = result.data;
    next();
  };
}

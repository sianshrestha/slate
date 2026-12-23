/**
 * Request validation.
 *
 * @packageDocumentation
 */
import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { ValidationError } from '../errors.js';

/**
 * Parses untrusted input.
 *
 * @param schema - Schema the input must match.
 * @param input - Body or query of a request.
 * @returns The parsed value, containing only known fields.
 * @throws {ValidationError} Lists the problem fields.
 */
export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
    );
  }
  return result.data;
}

/**
 * Creates middleware that checks the JSON body and replaces it with the parsed value, so the
 * controller only sees known fields. Invalid bodies are answered with 400 and the problem fields.
 *
 * @param schema - Schema the body must match.
 * @returns Express middleware.
 */
export function validateBody(schema: z.ZodType): RequestHandler {
  return (req, _res, next) => {
    req.body = parseInput(schema, req.body);
    next();
  };
}

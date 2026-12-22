/**
 * Helpers shared by the controllers.
 *
 * @packageDocumentation
 */
import type { Request } from 'express';
import { z } from 'zod';
import { NotFoundError } from '../errors.js';

/** Request whose JSON body was validated as `Body`. */
export type BodyRequest<Body> = Request<Record<string, string>, unknown, Body>;

const idSchema = z.uuid();

/**
 * Reads an ID from the URL. A malformed ID cannot belong to anything, so it is answered with 404
 * instead of reaching the database, which would fail on it.
 *
 * @param req - The current request.
 * @param req.params - URL parameters.
 * @param name - Name of the URL parameter.
 * @returns The ID.
 * @throws {NotFoundError} If the ID is malformed.
 */
export function idParam(req: { params: Record<string, unknown> }, name: string): string {
  const result = idSchema.safeParse(req.params[name]);
  if (!result.success) throw new NotFoundError();
  return result.data;
}

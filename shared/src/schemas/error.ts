/**
 * The error format every API endpoint uses.
 *
 * @packageDocumentation
 */
import { z } from 'zod';

/** Machine-readable error codes of the API. */
export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'BAD_REQUEST',
  'SERVICE_UNAVAILABLE',
  'INTERNAL',
] as const;

/** Body of every non-2xx API response. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    /** Problems per field; `path` is dotted, e.g. `shots.0.code`. */
    details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});

/** One of the {@link ERROR_CODES}. */
export type ErrorCode = (typeof ERROR_CODES)[number];
/** Body of every non-2xx API response. */
export type ApiError = z.infer<typeof apiErrorSchema>;
/** One invalid field. */
export type ErrorDetail = NonNullable<ApiError['error']['details']>[number];

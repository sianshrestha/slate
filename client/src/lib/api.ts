/**
 * The only place that talks to the API. Every answer is checked against the schema the server uses.
 *
 * @packageDocumentation
 */
import { apiErrorSchema, type ErrorCode, type ErrorDetail } from '@slate/shared';
import type { z } from 'zod';

/** What went wrong: a code of the API, or a problem on the way to it. */
export type RequestErrorCode = ErrorCode | 'NETWORK' | 'INVALID_RESPONSE';

/** A failed API call. The message can be shown to the user. */
export class RequestError extends Error {
  /** Reason, for code that reacts to it. */
  readonly code: RequestErrorCode;
  /** HTTP status, or 0 if there was no answer. */
  readonly status: number;
  /** Invalid fields, for forms. */
  readonly details: readonly ErrorDetail[];

  /**
   * Creates the error.
   *
   * @param code - Reason.
   * @param message - Text for the user.
   * @param status - HTTP status, or 0 if there was no answer.
   * @param details - Invalid fields.
   */
  constructor(
    code: RequestErrorCode,
    message: string,
    status = 0,
    details: readonly ErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'RequestError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/** Settings of an API call. */
export interface RequestOptions {
  /** HTTP method; `GET` if left out. */
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Data to send as JSON. */
  body?: unknown;
  /** Cancels the call. */
  signal?: AbortSignal;
}

/**
 * Calls the API.
 *
 * @param path - Path below `/api`, e.g. `/projects`.
 * @param schema - Shape of the answer; `z.undefined()` if there is none.
 * @param options - Method, body and signal.
 * @returns The checked answer.
 * @throws {RequestError} If the server cannot be reached, refuses, or answers something unexpected.
 */
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, signal } = options;
  let response: Response;
  let answer: unknown;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal: signal ?? null,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
    answer = parseJson(await response.text());
  } catch (error) {
    // A cancelled call is not a failure; the caller asked for it.
    if (signal?.aborted) throw error;
    throw new RequestError('NETWORK', 'Slate cannot be reached. Check your connection.');
  }

  if (!response.ok) throw refusal(response.status, answer);
  const result = schema.safeParse(answer);
  if (!result.success) {
    throw new RequestError(
      'INVALID_RESPONSE',
      'Slate sent an unexpected answer. Reload the page.',
      response.status,
    );
  }
  return result.data;
}

/**
 * Reads JSON without failing on anything else, e.g. an empty answer or the HTML page of a proxy.
 *
 * @param text - Body of the answer.
 * @returns The value, or `undefined` if the text is not JSON.
 */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Turns a refused call into an error.
 *
 * @param status - HTTP status.
 * @param answer - Body of the answer.
 * @returns The error with the message of the API, or a neutral one.
 */
function refusal(status: number, answer: unknown): RequestError {
  const parsed = apiErrorSchema.safeParse(answer);
  if (!parsed.success) {
    return new RequestError('INTERNAL', 'Something went wrong. Please try again.', status);
  }
  const { code, message, details } = parsed.data.error;
  return new RequestError(code, message, status, details);
}

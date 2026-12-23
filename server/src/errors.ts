/**
 * Errors the application raises on purpose. Services throw them without knowing about HTTP; the
 * error handler turns them into the API's error format.
 *
 * @packageDocumentation
 */
import type { ErrorCode, ErrorDetail } from '@slate/shared';

/** Base class: an expected failure whose message is safe to show to the user. */
export class AppError extends Error {
  /**
   * Creates an expected failure.
   *
   * @param status - HTTP status the error maps to.
   * @param code - Machine-readable code.
   * @param message - Text that is safe to show to the user.
   * @param details - Problems per field, for validation errors.
   */
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The request data is invalid (400). */
export class ValidationError extends AppError {
  /**
   * Creates a validation error.
   *
   * @param details - Problems per field.
   */
  constructor(details: ErrorDetail[]) {
    super(400, 'VALIDATION_FAILED', 'Please check the highlighted fields.', details);
  }
}

/** Not logged in, or the login failed (401). */
export class UnauthenticatedError extends AppError {
  /**
   * Creates an authentication error.
   *
   * @param message - Text for the user; must not reveal whether an account exists.
   */
  constructor(message = 'Please log in.') {
    super(401, 'UNAUTHENTICATED', message);
  }
}

/** The resource does not exist or belongs to someone else; the two are not told apart (404). */
export class NotFoundError extends AppError {
  /**
   * Creates a not-found error.
   *
   * @param message - Text for the user.
   */
  constructor(message = 'Not found.') {
    super(404, 'NOT_FOUND', message);
  }
}

/** The request contradicts existing data, e.g. a duplicate (409). */
export class ConflictError extends AppError {
  /**
   * Creates a conflict error.
   *
   * @param message - Text for the user.
   */
  constructor(message: string) {
    super(409, 'CONFLICT', message);
  }
}

/** Too many attempts (429). */
export class RateLimitedError extends AppError {
  /** Creates a rate-limit error. */
  constructor() {
    super(429, 'RATE_LIMITED', 'Too many attempts. Please try again in a few minutes.');
  }
}

/** A service Slate depends on did not answer (503). */
export class ServiceUnavailableError extends AppError {
  /**
   * Creates an unavailable error.
   *
   * @param message - Text for the user.
   */
  constructor(message: string) {
    super(503, 'SERVICE_UNAVAILABLE', message);
  }
}

/**
 * Contracts of the `/api/auth` endpoints, used by the server to validate and by the client's forms.
 *
 * @packageDocumentation
 */
import { z } from 'zod';

/**
 * Allowed password length. Length is the only rule (no forced symbols or digits); the upper limit
 * keeps the cost of hashing one password bounded.
 */
export const PASSWORD_LENGTH = { min: 10, max: 128 } as const;

/** Longest accepted display name, in characters. */
export const DISPLAY_NAME_MAX = 80;

const email = z
  .string()
  .trim()
  .max(254, 'Enter a shorter e-mail address.')
  .pipe(z.email('Enter a valid e-mail address.'));

/** Body of `POST /api/auth/register`. */
export const registerSchema = z.object({
  email,
  password: z
    .string()
    .min(PASSWORD_LENGTH.min, `Use at least ${PASSWORD_LENGTH.min} characters.`)
    .max(PASSWORD_LENGTH.max, `Use at most ${PASSWORD_LENGTH.max} characters.`),
  displayName: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(DISPLAY_NAME_MAX, `Use at most ${DISPLAY_NAME_MAX} characters.`),
});

/**
 * Body of `POST /api/auth/login`. It does not repeat the minimum password length: a password that
 * is too short is simply wrong, and the answer must not hint at why.
 */
export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(PASSWORD_LENGTH.max),
});

/** A user as the API returns it. Never contains the password hash. */
export const userSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  displayName: z.string(),
});

/** Validated registration data. */
export type RegisterInput = z.infer<typeof registerSchema>;
/** Validated login data. */
export type LoginInput = z.infer<typeof loginSchema>;
/** A user as the API returns it. */
export type User = z.infer<typeof userSchema>;

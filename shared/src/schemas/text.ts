/**
 * Building blocks for text fields.
 *
 * @packageDocumentation
 */
import { z } from 'zod';

/**
 * A trimmed text of limited length. NUL characters are refused because PostgreSQL cannot store them.
 *
 * @param max - Longest accepted length, in characters.
 * @returns The schema; an empty text is allowed.
 */
function text(max: number) {
  return z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .refine((value) => !value.includes('\0'), 'Remove the invalid character.');
}

/**
 * A text the user must fill in.
 *
 * @param max - Longest accepted length, in characters.
 * @param message - Shown when the field is empty.
 * @returns The schema.
 */
export function requiredText(max: number, message: string) {
  return text(max).min(1, message);
}

/**
 * A text the user may leave empty. An empty field is stored as `null`, so "no value" has only one
 * representation.
 *
 * @param max - Longest accepted length, in characters.
 * @returns The schema.
 */
export function optionalText(max: number) {
  return text(max)
    .transform((value) => (value === '' ? null : value))
    .nullable();
}

/**
 * A scene number or shot code such as `4`, `4A` or `12-B`. It is stored in capitals, so `4a` and
 * `4A` cannot exist side by side.
 *
 * @param message - Shown when the field is empty.
 * @returns The schema.
 */
export function slateCode(message: string) {
  return requiredText(10, message)
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9./-]*$/, 'Use letters, digits, "-", "." or "/", e.g. 4A.');
}

/**
 * Makes every field of a schema optional for a `PATCH` body, but refuses a body without any known
 * field.
 *
 * @param schema - The full schema. It must not contain defaults, or a patch would reset fields the
 * client did not send.
 * @returns The schema of the patch.
 */
export function patchOf<Shape extends z.ZodRawShape>(schema: z.ZodObject<Shape>) {
  return schema
    .partial()
    .refine((patch) => Object.keys(patch).length > 0, 'Send at least one field to change.');
}

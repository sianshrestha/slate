/**
 * Shows errors of the API in a form.
 *
 * @packageDocumentation
 */
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { RequestError } from './api';

/**
 * Puts each invalid field's message beside the field and everything else above the form.
 *
 * @param form - The form.
 * @param error - The failed call.
 */
export function showError<Values extends FieldValues, Output>(
  form: UseFormReturn<Values, unknown, Output>,
  error: unknown,
): void {
  const fields = Object.keys(form.getValues());
  const details = error instanceof RequestError ? error.details : [];
  const known = details.filter((detail) => fields.includes(detail.path));
  known.forEach(({ path, message }, index) => {
    form.setError(path as Path<Values>, { message }, { shouldFocus: index === 0 });
  });
  if (known.length === 0) {
    const message = error instanceof RequestError ? error.message : 'Something went wrong.';
    form.setError('root', { message });
  }
}

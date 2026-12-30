/**
 * Shows errors of the API in a form.
 *
 * @packageDocumentation
 */
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { RequestError } from './api';

/**
 * Puts each message beside the field it is about and everything else above the form.
 *
 * @param form - The form.
 * @param error - The failed call.
 * @param unique - The field that must be unique, if there is one; a conflict is shown there.
 */
export function showError<Values extends FieldValues, Output>(
  form: UseFormReturn<Values, unknown, Output>,
  error: unknown,
  unique?: Path<Values>,
): void {
  if (unique && error instanceof RequestError && error.code === 'CONFLICT') {
    form.setError(unique, { message: error.message }, { shouldFocus: true });
    return;
  }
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

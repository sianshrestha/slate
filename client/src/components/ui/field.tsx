/**
 * Form fields of the design system: label, control and error message, tied together for screen
 * readers.
 *
 * @packageDocumentation
 */
import { ChevronDown, OctagonX } from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Class names of a control, for fields with their own markup. */
export const CONTROL =
  'min-h-11 w-full rounded-sm border border-control-border bg-surface px-3 py-2 text-input text-text placeholder:text-text-muted aria-invalid:border-danger md:text-body';

/** What every field has in common. */
interface FieldProps {
  /** Name of the field. */
  label: string;
  /** What is wrong with the value. */
  error?: string | undefined;
  /** What to enter; hidden while there is an error. */
  hint?: string;
}

/** Properties of {@link TextField}. */
export type TextFieldProps = ComponentProps<'input'> & FieldProps;

/**
 * A field for one line of text.
 *
 * @param props - Label, error, hint and the properties of an `input` element.
 * @returns The field.
 */
export function TextField(props: TextFieldProps) {
  const { label, error, hint, className, ...rest } = props;
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input {...rest} {...describe(id, error, hint)} className={cn(CONTROL, className)} />
    </Field>
  );
}

/** Properties of {@link TextArea}. */
export type TextAreaProps = ComponentProps<'textarea'> & FieldProps;

/**
 * A field for several lines of text.
 *
 * @param props - Label, error, hint and the properties of a `textarea` element.
 * @returns The field.
 */
export function TextArea(props: TextAreaProps) {
  const { label, error, hint, className, ...rest } = props;
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <textarea
        rows={3}
        {...rest}
        {...describe(id, error, hint)}
        className={cn(CONTROL, className)}
      />
    </Field>
  );
}

/** Properties of {@link SelectField}. */
export type SelectFieldProps = ComponentProps<'select'> & FieldProps;

/**
 * A choice from a fixed list, with the browser's own menu.
 *
 * @param props - Label, error, hint and the properties of a `select` element with its options.
 * @returns The field.
 */
export function SelectField(props: SelectFieldProps) {
  const { label, error, hint, className, ...rest } = props;
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <select
          {...rest}
          {...describe(id, error, hint)}
          className={cn(CONTROL, 'appearance-none pr-10', className)}
        />
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.75}
          className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-text-secondary"
        />
      </div>
    </Field>
  );
}

/**
 * A password field that can show what was typed.
 *
 * @param props - Label, error, hint and the properties of an `input` element.
 * @returns The field.
 */
export function PasswordField(props: TextFieldProps) {
  const { label, error, hint, className, ...rest } = props;
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <input
          {...rest}
          {...describe(id, error, hint)}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          spellCheck={false}
          className={cn(CONTROL, 'pr-18', className)}
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 rounded-sm px-3 text-button text-text-secondary hover:text-text"
          onClick={() => {
            setVisible(!visible);
          }}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
    </Field>
  );
}

/** Properties of {@link FormError}. */
export interface FormErrorProps {
  /** What went wrong; nothing is shown without it. */
  message?: string | undefined;
}

/**
 * An error that concerns the whole form.
 *
 * @param props - The message.
 * @returns The message with an icon, or nothing.
 */
export function FormError(props: FormErrorProps) {
  if (props.message === undefined) return null;
  return (
    <p role="alert" className="flex gap-2 rounded-sm bg-danger-soft p-3 text-danger">
      <OctagonX aria-hidden="true" strokeWidth={1.75} className="mt-0.5 size-4 shrink-0" />
      {props.message}
    </p>
  );
}

/**
 * Connects a control with its label and message.
 *
 * @param id - ID of the control.
 * @param error - Error message, if any.
 * @param hint - Hint, if any.
 * @returns Attributes for the control.
 */
export function describe(id: string, error: string | undefined, hint: string | undefined) {
  return {
    id,
    'aria-invalid': error !== undefined || undefined,
    'aria-describedby': (error ?? hint) === undefined ? undefined : `${id}-message`,
  };
}

/** Properties of {@link Field}. */
export interface FieldFrameProps {
  /** ID of the control. */
  id: string;
  /** Name of the field. */
  label: string;
  /** Error message, if any. */
  error: string | undefined;
  /** Hint, if any. */
  hint: string | undefined;
  /** The control. */
  children: ReactNode;
}

/**
 * Label above and message below a control.
 *
 * @param props - Texts and control.
 * @returns The three parts.
 */
export function Field(props: FieldFrameProps) {
  const { id, label, error, hint, children } = props;
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-label">
        {label}
      </label>
      {children}
      {(error ?? hint) !== undefined && (
        <p
          id={`${id}-message`}
          className={cn('text-body-sm', error === undefined ? 'text-text-muted' : 'text-danger')}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

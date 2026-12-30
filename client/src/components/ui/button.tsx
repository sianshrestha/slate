/**
 * Button of the design system.
 *
 * @packageDocumentation
 */
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** Class names of a button, for links that look like one. */
export const buttonVariants = cva(
  [
    'inline-flex min-h-10 items-center justify-center gap-2 rounded-sm border border-transparent',
    'px-4 py-2 text-button transition duration-150 ease-out active:scale-98 pointer-coarse:min-h-11',
    'aria-disabled:pointer-events-none aria-disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent hover:bg-accent-hover',
        secondary: 'border-control-border bg-surface text-text hover:bg-surface-sunken',
        ghost: 'text-text-secondary hover:bg-surface-sunken hover:text-text',
        danger: 'border-danger bg-surface text-danger hover:bg-danger-soft',
      },
      shape: {
        text: '',
        /** Only an icon: needs an `aria-label`. */
        icon: 'w-10 px-0 pointer-coarse:w-11',
      },
    },
    defaultVariants: { variant: 'secondary', shape: 'text' },
  },
);

/** Properties of {@link Button}. */
export type ButtonProps = Omit<ComponentProps<'button'>, 'disabled'> &
  VariantProps<typeof buttonVariants> & {
    /** Its action is running: the button ignores clicks but keeps the keyboard focus. */
    pending?: boolean;
    /** Nothing to do at the moment, e.g. "Move up" in the first row; behaves like `pending`. */
    unavailable?: boolean;
  };

/**
 * A button. At most one per view is `primary`; `danger` always asks for confirmation.
 *
 * @param props - Variant and the properties of a `button` element.
 * @returns The button.
 */
export function Button(props: ButtonProps) {
  const {
    variant,
    shape,
    className,
    type = 'button',
    pending = false,
    unavailable = false,
    onClick,
    ...rest
  } = props;
  const blocked = pending || unavailable;
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, shape }), className)}
      aria-disabled={blocked || undefined}
      onClick={(event) => {
        // Also stops a form from being sent twice, because Enter clicks the submit button.
        if (blocked) event.preventDefault();
        else onClick?.(event);
      }}
      {...rest}
    />
  );
}

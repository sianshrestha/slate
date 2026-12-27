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
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent hover:bg-accent-hover',
        secondary: 'border-control-border bg-surface text-text hover:bg-surface-sunken',
        ghost: 'text-text-secondary hover:bg-surface-sunken hover:text-text',
        danger: 'border-danger bg-surface text-danger hover:bg-danger-soft',
      },
    },
    defaultVariants: { variant: 'secondary' },
  },
);

/** Properties of {@link Button}. */
export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

/**
 * A button. At most one per view is `primary`; `danger` always asks for confirmation.
 *
 * @param props - Variant and the properties of a `button` element.
 * @returns The button.
 */
export function Button(props: ButtonProps) {
  const { variant, className, type = 'button', ...rest } = props;
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...rest} />;
}

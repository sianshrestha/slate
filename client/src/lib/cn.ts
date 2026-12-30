/**
 * Joins class names.
 *
 * @packageDocumentation
 */
import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * Knows the names of the Slate tokens. Without this list `text-button` (a size) and
 * `text-on-accent` (a colour) would count as the same setting, and one would remove the other.
 */
const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        'display',
        'h1',
        'h1-compact',
        'h2',
        'h3',
        'body',
        'body-sm',
        'label',
        'button',
        'input',
        'data',
        'data-lg',
        'data-sm',
      ],
      radius: ['pill'],
      shadow: ['card', 'dialog'],
    },
  },
});

/**
 * Joins class names; if two set the same property, the later one wins. Lets a component accept a
 * `className` that overrides its own styles.
 *
 * @param classes - Class names, or falsy values to skip.
 * @returns The class attribute.
 */
export function cn(...classes: ClassValue[]): string {
  return merge(clsx(classes));
}

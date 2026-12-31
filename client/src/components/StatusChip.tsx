/**
 * Status of the design system: always icon, word and colour together.
 *
 * @packageDocumentation
 */
import { CircleCheck, CircleSlash, Info, OctagonX, Sun, TriangleAlert } from 'lucide-react';
import { cn } from '../lib/cn';

const VARIANTS = {
  success: { icon: CircleCheck, className: 'bg-success-soft text-success' },
  warning: { icon: TriangleAlert, className: 'bg-warning-soft text-warning' },
  danger: { icon: OctagonX, className: 'bg-danger-soft text-danger' },
  golden: { icon: Sun, className: 'bg-golden-soft text-golden-ink' },
  info: { icon: Info, className: 'bg-info-soft text-info' },
  neutral: { icon: CircleSlash, className: 'bg-surface-sunken text-text-secondary' },
};

/** Properties of {@link StatusChip}. */
export interface StatusChipProps {
  /** Meaning, which decides colour and icon. */
  variant: keyof typeof VARIANTS;
  /** The status in at most three words. */
  children: string;
}

/**
 * A pill that states one status.
 *
 * @param props - Meaning and word.
 * @returns The pill.
 */
export function StatusChip(props: StatusChipProps) {
  const { icon: Icon, className } = VARIANTS[props.variant];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-body-sm font-medium print:px-0',
        className,
      )}
    >
      <Icon aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
      {props.children}
    </span>
  );
}

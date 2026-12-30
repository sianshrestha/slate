/**
 * What the conditions check found about one shot.
 *
 * @packageDocumentation
 */
import type { DayConditions, Warning } from '@slate/shared';
import { useId, useState } from 'react';
import { StatusChip } from '../../components/StatusChip';
import { cn } from '../../lib/cn';
import { bySeverity, nameOf, SEVERITY_VARIANTS } from './findings';

/** Properties of {@link ShotFindings}. */
export interface ShotFindingsProps {
  /** Code of the shot. */
  code: string;
  /** Findings about the shot; at least one. */
  findings: Warning[];
  /** The conditions they belong to. */
  conditions: DayConditions;
  /** Whether the plan has changed since the check. */
  outdated: boolean;
}

/**
 * The most serious finding as a chip, which opens the full sentences below it. They open in the
 * flow of the page, so they work with a finger and are never cut off.
 *
 * @param props - Shot and findings.
 * @returns The chip and, once opened, the sentences.
 */
export function ShotFindings(props: ShotFindingsProps) {
  const { code, conditions, outdated } = props;
  const [open, setOpen] = useState(false);
  const id = useId();
  const findings = bySeverity(props.findings);
  const [worst, ...others] = findings;
  if (!worst) return null;
  const name = nameOf(worst, conditions);
  const more = others.length > 0 ? `+${others.length}` : '';
  return (
    <div className={cn('basis-full transition-opacity', outdated && 'opacity-50')}>
      <button
        type="button"
        aria-label={`Shot ${code}: ${name} ${more}`.trim()}
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-8 items-center gap-1.5 rounded-pill pointer-coarse:min-h-11"
        onClick={() => {
          setOpen(!open);
        }}
      >
        <StatusChip variant={SEVERITY_VARIANTS[worst.severity]}>{name}</StatusChip>
        {more && <span className="text-body-sm text-text-secondary">{more}</span>}
      </button>
      <ul id={id} hidden={!open} className="grid gap-1 pb-1 text-body-sm">
        {findings.map(({ rule, message }) => (
          <li key={rule + message}>{message}</li>
        ))}
      </ul>
    </div>
  );
}

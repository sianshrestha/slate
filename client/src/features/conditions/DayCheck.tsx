/**
 * Result of the conditions check in one word, for lists of shoot days.
 *
 * @packageDocumentation
 */
import { StatusChip } from '../../components/StatusChip';
import { bySeverity, nameOf, SEVERITY_VARIANTS } from './findings';
import { useConditions } from './useConditions';

/** Properties of {@link DayCheck}. */
export interface DayCheckProps {
  /** ID of the day. */
  dayId: string;
}

/**
 * The most serious finding of a day. Good news alone counts as "all clear", and a failed check is
 * named, so that a missing warning is never mistaken for a safe day.
 *
 * @param props - The day.
 * @returns The chip, or nothing while the check is running.
 */
export function DayCheck(props: DayCheckProps) {
  const conditions = useConditions(props.dayId);
  if (conditions.isPending) return null;
  if (conditions.isError) return <StatusChip variant="neutral">Not checked</StatusChip>;
  const [worst] = bySeverity(conditions.data.warnings);
  if (!worst || worst.severity === 'positive') {
    return <StatusChip variant="success">All clear</StatusChip>;
  }
  return (
    <StatusChip variant={SEVERITY_VARIANTS[worst.severity]}>
      {nameOf(worst, conditions.data)}
    </StatusChip>
  );
}

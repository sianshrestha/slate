/**
 * Describes a shot in one or two lines.
 *
 * @packageDocumentation
 */
import type { ScheduledShot } from '@slate/shared';
import { MOVEMENT_NAMES, SIZE_NAMES } from '../scenes/vocabulary';

/** Properties of {@link ShotSummary}. */
export interface ShotSummaryProps {
  /** The shot. */
  shot: ScheduledShot;
}

/**
 * Size, lens, movement and duration, e.g. "WS · 24 mm · Static · 30 min". On narrow screens, a line
 * never ends between a number and its unit.
 *
 * @param props - The shot.
 * @returns The text.
 */
export function ShotSummary(props: ShotSummaryProps) {
  const { size, lensMm, movement, estMinutes } = props.shot;
  return (
    <span className="text-body-sm text-text-secondary">
      {[
        size === 'INSERT' ? SIZE_NAMES.INSERT : size,
        lensMm !== null && `${lensMm}\u00a0mm`,
        MOVEMENT_NAMES[movement],
        `${estMinutes}\u00a0min`,
      ]
        .filter(Boolean)
        .join(' · ')}
    </span>
  );
}

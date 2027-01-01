/**
 * One shot in on-set mode.
 *
 * @packageDocumentation
 */
import type { ScheduledShot, ShotStatus } from '@slate/shared';
import { Circle, CircleCheck, CircleSlash } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/cn';
import { STATUS_NAMES } from '../scenes/vocabulary';
import { ShotSummary } from '../schedule/ShotSummary';

/** Properties of {@link ShotRow}. */
export interface ShotRowProps {
  /** The shot. */
  shot: ScheduledShot;
  /** Planned start, `HH:MM`. */
  startTime: string | undefined;
  /** Whether it is the next one to shoot. */
  isNext: boolean;
  /** Called with the new status. */
  onMark: (status: ShotStatus) => void;
}

const MARKS = [
  { status: 'DONE', icon: CircleCheck, className: 'border-success bg-success-soft text-success' },
  { status: 'CUT', icon: CircleSlash, className: 'bg-surface-sunken text-text-secondary' },
] as const;

/**
 * Planned time, code and description, with a switch each for "done" and "cut". A second tap takes
 * the mark back, because on set a wrong tap is likely.
 *
 * @param props - The shot and what to do on a tap.
 * @returns The list item.
 */
export function ShotRow(props: ShotRowProps) {
  const { shot, startTime, isNext, onMark } = props;
  const { code, scene, status, notes } = shot;
  return (
    <li
      aria-current={isNext ? 'step' : undefined}
      className={cn(
        'flex min-h-14 scroll-mt-40 flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-surface p-3',
        isNext && 'border-accent',
      )}
    >
      <div className={cn('min-w-0 flex-1', status !== 'PLANNED' && 'text-text-muted')}>
        <p className="flex flex-wrap items-baseline gap-x-3 font-mono text-data tabular-nums">
          <span>{startTime}</span>
          <span className={cn('font-semibold', status === 'CUT' && 'line-through')}>{code}</span>
          {isNext && <span className="font-sans text-label text-accent-ink">Next</span>}
        </p>
        <p>
          <ShotSummary shot={shot} />
        </p>
        <p className="text-body-sm wrap-anywhere text-text-muted">
          {scene.setting} · {scene.timeOfDay} · {scene.locationName}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {MARKS.map((mark) => {
          const isOn = status === mark.status;
          const Icon = isOn ? mark.icon : Circle;
          return (
            <Button
              key={mark.status}
              aria-pressed={isOn}
              aria-label={`${STATUS_NAMES[mark.status]}, shot ${code}`}
              className={cn('min-h-12 px-3 pointer-coarse:min-h-12', isOn && mark.className)}
              onClick={() => {
                onMark(isOn ? 'PLANNED' : mark.status);
              }}
            >
              <Icon aria-hidden="true" strokeWidth={1.75} className="size-4" />
              {STATUS_NAMES[mark.status]}
            </Button>
          );
        })}
      </div>
      {isNext && notes !== null && (
        <p className="basis-full text-body-sm wrap-anywhere whitespace-pre-line">{notes}</p>
      )}
    </li>
  );
}

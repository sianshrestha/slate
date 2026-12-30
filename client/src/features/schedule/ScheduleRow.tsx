/**
 * One shot in the schedule.
 *
 * @packageDocumentation
 */
import { useSortable } from '@dnd-kit/sortable';
import type { ScheduledShot, TimelineEntry } from '@slate/shared';
import { ArrowDown, ArrowUp, GripVertical, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/cn';
import { ShotSummary } from './ShotSummary';

/** Properties of {@link ScheduleRow}. */
export interface ScheduleRowProps {
  /** The shot. */
  shot: ScheduledShot;
  /** Its times; during a drag, the times it would have after the drop. */
  entry: TimelineEntry | undefined;
  /** Whether it is the first row. */
  first: boolean;
  /** Whether it is the last row. */
  last: boolean;
  /** Where a new shot that is dragged over the list would be added. */
  gap: 'above' | 'below' | null;
  /** What the conditions check found about the shot. */
  findings: ReactNode;
  /** Moves the shot up (-1) or down (1). */
  onMove: (step: -1 | 1) => void;
  /** Takes the shot off the day. */
  onRemove: () => void;
}

/**
 * Handle, start time, code, description and the buttons that do the same as dragging.
 *
 * @param props - Shot, times and what to do with it.
 * @returns The row.
 */
export function ScheduleRow(props: ScheduleRowProps) {
  const { shot, entry, first, last, gap, findings, onMove, onRemove } = props;
  const { code, scene } = shot;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: shot.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: transform ? `translateY(${transform.y}px)` : undefined, transition }}
      className={cn(
        'relative flex items-center gap-1 rounded-md border bg-surface pr-1 shadow-card md:gap-2',
        isDragging && 'z-10 border-accent bg-accent-soft',
        gap !== null &&
          "before:absolute before:inset-x-0 before:h-1 before:rounded-pill before:bg-accent before:content-['']",
        gap === 'above' && 'before:-top-1.5',
        gap === 'below' && 'before:-bottom-1.5',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Move shot ${code}`}
        className="flex min-h-13 w-11 shrink-0 cursor-grab touch-manipulation items-center justify-center self-stretch rounded-sm text-text-muted select-none hover:text-text active:cursor-grabbing"
      >
        <GripVertical aria-hidden="true" strokeWidth={1.75} className="size-5" />
      </button>
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 py-2">
        <span className="font-mono text-data tabular-nums">{entry?.startTime}</span>
        <span className="font-mono text-data font-semibold xl:min-w-12">{code}</span>
        <span className="min-w-0 max-xl:basis-full xl:flex-1">
          <ShotSummary shot={shot} />
          <span className="block truncate text-body-sm text-text-muted">
            {scene.setting} · {scene.timeOfDay} · {scene.locationName}
          </span>
        </span>
        {findings}
      </div>
      <div className="flex shrink-0">
        <Button
          variant="ghost"
          shape="icon"
          unavailable={first}
          aria-label={`Move shot ${code} up`}
          onClick={() => {
            onMove(-1);
          }}
        >
          <ArrowUp aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </Button>
        <Button
          variant="ghost"
          shape="icon"
          unavailable={last}
          aria-label={`Move shot ${code} down`}
          onClick={() => {
            onMove(1);
          }}
        >
          <ArrowDown aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </Button>
        <Button
          variant="ghost"
          shape="icon"
          aria-label={`Take shot ${code} off the day`}
          onClick={onRemove}
        >
          <X aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </Button>
      </div>
    </li>
  );
}

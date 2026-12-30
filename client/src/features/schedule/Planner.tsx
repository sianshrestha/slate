/**
 * Puts the shots of a shoot day in order.
 *
 * @packageDocumentation
 */
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragMoveEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { computeTimeline, type ScheduledShot, type ShootDayWithShots } from '@slate/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { StatusChip } from '../../components/StatusChip';
import { showToast } from '../../components/ui/toast';
import { cn } from '../../lib/cn';
import { countOf } from '../../lib/format';
import { ConditionsPanel } from '../conditions/ConditionsPanel';
import { isProblem } from '../conditions/findings';
import { ShotFindings } from '../conditions/ShotFindings';
import { SunBand } from '../conditions/SunBand';
import { useConditions } from '../conditions/useConditions';
import { useScenes } from '../scenes/useScenes';
import { OpenShots } from './OpenShots';
import { openScenes, placeAt } from './order';
import { ScheduleRow } from './ScheduleRow';
import { ShotSummary } from './ShotSummary';
import { useOrder } from './useOrder';

/** ID of the area that takes new shots. */
const SCHEDULE = 'schedule';

/** The views of which phones show one at a time. */
type View = 'schedule' | 'add' | 'conditions';

/** A shot that is being dragged and the position it would get. */
interface Drag {
  /** The shot. */
  shot: ScheduledShot;
  /** Whether it is not on the day yet. */
  isNew: boolean;
  /** Position after a drop, or `null` outside the schedule. */
  index: number | null;
}

/**
 * Finds the row a dragged shot belongs to. A new shot must be over the schedule, so that it is not
 * added by dropping it anywhere else.
 *
 * @param args - Positions of the shot and the rows.
 * @returns The nearest row, or the schedule itself while it is empty.
 */
const findRow: CollisionDetection = (args) => {
  const isRow = ({ id }: { id: string | number }) => id !== SCHEDULE;
  const rows = closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(isRow),
  });
  if (args.active.data.current?.shot === undefined) return rows;
  const area = pointerWithin({
    ...args,
    droppableContainers: args.droppableContainers.filter((container) => !isRow(container)),
  });
  return area.length > 0 && rows.length > 0 ? rows : area;
};

/** Properties of {@link Planner}. */
export interface PlannerProps {
  /** The day as it is stored. */
  day: ShootDayWithShots;
}

/**
 * Unscheduled shots, schedule and conditions; on phones one of them at a time. While a shot is
 * dragged, all times already show what a drop would lead to. The warnings follow once it is saved,
 * because the server checks them.
 *
 * @param props - The day.
 * @returns The planner.
 */
export function Planner(props: PlannerProps) {
  const { day } = props;
  const scenes = useScenes(day.projectId);
  const conditions = useConditions(day.id);
  const { shots, isSaving, change } = useOrder(day);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [view, setView] = useState<View>('schedule');
  const [spoken, setSpoken] = useState('');
  const scheduleHeading = useRef<HTMLHeadingElement>(null);
  const openHeading = useRef<HTMLHeadingElement>(null);
  /** Where the focus goes if the button that had it disappears. */
  const nextFocus = useRef<(() => HTMLElement | null) | null>(null);

  const preview =
    drag === null || drag.index === null ? shots : placeAt(shots, drag.shot, drag.index);
  const timeline = computeTimeline(day, preview);
  const entries = new Map(timeline.entries.map((entry) => [entry.shotId, entry]));
  const open = openScenes(scenes.data ?? [], day.id, shots);
  const openCount = open.reduce((sum, scene) => sum + scene.shots.length, 0);

  // After a failed check the cache still has the previous result, which may not fit the plan.
  const checked = conditions.isSuccess ? conditions.data : undefined;
  const problemCount = checked?.warnings.filter(isProblem).length ?? 0;
  const outdated = isSaving || drag !== null || conditions.isFetching;
  const views: Record<View, string> = {
    schedule: `Schedule (${shots.length})`,
    add: `Add shots (${openCount})`,
    conditions: problemCount > 0 ? `Conditions (${problemCount})` : 'Conditions',
  };

  /**
   * Shows what the check found about a shot.
   *
   * @param shot - The shot.
   * @returns The findings, or `null` if there are none.
   */
  const findingsOf = (shot: ScheduledShot) => {
    const findings = checked?.warnings.filter(({ shotIds }) => shotIds.includes(shot.id)) ?? [];
    if (!checked || findings.length === 0) return null;
    return (
      <ShotFindings code={shot.code} findings={findings} conditions={checked} outdated={outdated} />
    );
  };

  useEffect(() => {
    if (document.activeElement === document.body) nextFocus.current?.()?.focus();
    nextFocus.current = null;
  }, [shots]);

  /**
   * Finds out where a dragged shot would land.
   *
   * @param event - Position of the drag.
   * @returns The shot and its position.
   */
  const locate = (event: DragMoveEvent): Drag | null => {
    const { active, over } = event;
    const added = active.data.current?.shot as ScheduledShot | undefined;
    const shot = added ?? shots.find(({ id }) => id === active.id);
    if (!shot) return null;
    const isNew = added !== undefined;
    if (!over) return { shot, isNew, index: null };
    const row = shots.findIndex(({ id }) => id === over.id);
    if (row === -1) return { shot, isNew, index: shots.length };
    if (!isNew) return { shot, isNew, index: row };
    const dragged = active.rect.current.translated;
    const isBelow =
      dragged !== null && dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2;
    return { shot, isNew, index: isBelow ? row + 1 : row };
  };

  const follow = (event: DragMoveEvent) => {
    const next = locate(event);
    // The event comes with every pixel; only another position changes the times.
    setDrag((now) => (now && next && now.index === next.index ? now : next));
  };

  const add = (shot: ScheduledShot) => {
    const all = open.flatMap((scene) => scene.shots);
    const position = all.findIndex(({ id }) => id === shot.id);
    const neighbour = all[position + 1] ?? all[position - 1];
    nextFocus.current = () =>
      (neighbour && document.getElementById(`add ${neighbour.id}`)) ?? openHeading.current;
    const entry = computeTimeline(day, [...shots, shot]).entries.at(-1);
    showToast(`${shot.code} added · ${entry?.startTime}–${entry?.endTime}`);
    change([...shots, shot]);
  };

  const move = (shot: ScheduledShot, index: number) => {
    const next = placeAt(shots, shot, index);
    const time = computeTimeline(day, next).entries[index]?.startTime;
    setSpoken(`${shot.code} is now ${index + 1} of ${shots.length}, at ${time}.`);
    change(next);
  };

  const remove = (shot: ScheduledShot) => {
    nextFocus.current = () => scheduleHeading.current;
    change(shots.filter(({ id }) => id !== shot.id));
  };

  /**
   * Says where the dragged shot is.
   *
   * @param event - Position of the drag.
   * @returns The sentence for screen readers.
   */
  const describe = (event: DragMoveEvent) => {
    const at = locate(event);
    if (!at) return undefined;
    if (at.index === null) return `${at.shot.code} is outside the schedule.`;
    const next = placeAt(shots, at.shot, at.index);
    const time = computeTimeline(day, next).entries[at.index]?.startTime;
    return `${at.shot.code} at position ${at.index + 1} of ${next.length}, ${time}.`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const shot = shots.find(({ id }) => id === active.id);
      return shot && `Picked up ${shot.code}.`;
    },
    onDragOver: (event) => describe(event as DragMoveEvent),
    onDragEnd: (event) => {
      const text = describe(event as DragMoveEvent);
      return text && `Dropped. ${text}`;
    },
    onDragCancel: () => 'Cancelled. The order has not changed.',
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // Without the delay, scrolling with a finger on a handle would move the shot.
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findRow}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'Press space to pick up the shot, the arrow keys to move it, space to drop it and escape to cancel.',
        },
      }}
      onDragStart={(event) => {
        const shot = event.active.data.current?.shot as ScheduledShot | undefined;
        if (shot) setDrag({ shot, isNew: true, index: null });
      }}
      onDragMove={follow}
      onDragOver={follow}
      onDragCancel={() => {
        setDrag(null);
      }}
      onDragEnd={(event) => {
        const at = locate(event);
        setDrag(null);
        if (!at || at.index === null) return;
        if (!at.isNew && shots[at.index]?.id === at.shot.id) return;
        change(placeAt(shots, at.shot, at.index));
      }}
    >
      {checked && <SunBand conditions={checked} shots={preview} entries={timeline.entries} />}
      {/* Keeps the lists from jumping down when the light arrives. */}
      {conditions.isPending && <div className="mb-6 h-12 md:h-13" />}
      <div role="group" aria-label="View" className="mb-4 flex gap-2 md:hidden">
        {(['schedule', 'add', 'conditions'] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={view === name}
            className={cn(
              'min-h-11 flex-1 rounded-sm border bg-surface text-button text-text-secondary',
              view === name && 'border-accent bg-accent-soft text-text',
            )}
            onClick={() => {
              setView(name);
            }}
          >
            {views[name]}
          </button>
        ))}
      </div>
      <div className="grid items-start gap-6 md:grid-cols-5 lg:grid-cols-12">
        <section
          className={cn(
            'min-w-0 rounded-md md:col-span-2 lg:col-span-3 md:bg-surface-sunken md:p-4',
            view !== 'add' && 'max-md:hidden',
          )}
        >
          <h2 ref={openHeading} tabIndex={-1} className="mb-3 text-h2">
            Unscheduled shots
          </h2>
          {scenes.isPending ? (
            <LoadingState label="Loading shots" />
          ) : scenes.isError ? (
            <ErrorState
              title="Shots could not be loaded"
              message={scenes.error.message}
              onRetry={() => void scenes.refetch()}
            />
          ) : openCount > 0 ? (
            <OpenShots scenes={open} onAdd={add} />
          ) : (
            <p className="text-text-secondary">
              {scenes.data.some((scene) => scene.shots.length > 0)
                ? 'Every shot has a day.'
                : 'This project has no shots yet. Add them to its scenes first.'}
            </p>
          )}
        </section>
        <section
          className={cn(
            'min-w-0 md:col-span-3 md:pt-4 lg:col-span-6',
            view !== 'schedule' && 'max-md:hidden',
          )}
        >
          <div className="mb-3 flex min-h-7 flex-wrap items-center gap-x-4 gap-y-1">
            <h2 ref={scheduleHeading} tabIndex={-1} className="text-h2">
              Schedule
            </h2>
            {preview.length > 0 && (
              <p className="text-text-secondary">
                {countOf(preview.length, 'shot')} · {timeline.totalMinutes} min · wrap ≈{' '}
                <span className="font-mono text-data text-text">{timeline.wrapTime}</span>
              </p>
            )}
            {preview.length > 0 && (timeline.overrunMinutes ?? 0) > 0 && (
              <StatusChip variant="warning">{`${timeline.overrunMinutes} min over`}</StatusChip>
            )}
          </div>
          <p role="status" className="sr-only">
            {spoken}
          </p>
          <SortableContext items={shots} strategy={verticalListSortingStrategy}>
            <ScheduleArea takesNew={drag?.isNew ?? false}>
              {shots.map((shot, index) => (
                <ScheduleRow
                  key={shot.id}
                  shot={shot}
                  entry={entries.get(shot.id)}
                  first={index === 0}
                  last={index === shots.length - 1}
                  gap={
                    !drag?.isNew
                      ? null
                      : drag.index === index
                        ? 'above'
                        : drag.index === shots.length && index === shots.length - 1
                          ? 'below'
                          : null
                  }
                  findings={findingsOf(shot)}
                  onMove={(step) => {
                    move(shot, index + step);
                  }}
                  onRemove={() => {
                    remove(shot);
                  }}
                />
              ))}
              {shots.length === 0 && (
                <li
                  className={cn(
                    'rounded-md border border-dashed border-control-border px-4 py-12 text-center text-text-secondary',
                    drag?.index === 0 && 'border-accent bg-accent-soft text-text',
                  )}
                >
                  <span className="md:hidden">Nothing planned yet. Choose “Add shots”.</span>
                  <span className="max-md:hidden">
                    Nothing planned yet. Drag shots here or press the plus.
                  </span>
                </li>
              )}
            </ScheduleArea>
          </SortableContext>
        </section>
        <section
          className={cn(
            'min-w-0 rounded-md md:border md:bg-surface md:p-4 md:max-lg:order-first md:max-lg:col-span-5 lg:col-span-3',
            view !== 'conditions' && 'max-md:hidden',
          )}
        >
          <h2 className="mb-3 text-h2">Conditions</h2>
          <ConditionsPanel query={conditions} entries={timeline.entries} outdated={outdated} />
        </section>
      </div>
      <DragOverlay dropAnimation={null}>
        {drag?.isNew && (
          <div className="flex items-center gap-3 rounded-md border border-accent bg-accent-soft px-4 py-3 shadow-dialog">
            <span className="font-mono text-data font-semibold">{drag.shot.code}</span>
            <ShotSummary shot={drag.shot} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

/** Properties of {@link ScheduleArea}. */
interface ScheduleAreaProps {
  /** Whether a new shot is being dragged. Otherwise the arrow keys would also stop at the list. */
  takesNew: boolean;
  /** The rows. */
  children: ReactNode;
}

/**
 * The list that takes new shots. A component of its own, because only components inside
 * `DndContext` can take part in dragging.
 *
 * @param props - The rows and whether they take new shots.
 * @returns The list.
 */
function ScheduleArea(props: ScheduleAreaProps) {
  const { takesNew, children } = props;
  const { setNodeRef } = useDroppable({ id: SCHEDULE, disabled: !takesNew });
  return (
    <ol ref={setNodeRef} aria-label="Shots in shooting order" className="grid grid-cols-1 gap-2">
      {children}
    </ol>
  );
}

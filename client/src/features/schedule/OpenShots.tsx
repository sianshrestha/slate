/**
 * Shots that are not scheduled yet.
 *
 * @packageDocumentation
 */
import { useDraggable } from '@dnd-kit/core';
import type { ScheduledShot } from '@slate/shared';
import { GripVertical, Plus } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/cn';
import type { OpenScene } from './order';
import { ShotSummary } from './ShotSummary';

/** Properties of {@link OpenShots}. */
export interface OpenShotsProps {
  /** Scenes with their shots without a day. */
  scenes: OpenScene[];
  /** Adds a shot at the end of the schedule. */
  onAdd: (shot: ScheduledShot) => void;
}

/**
 * The shots by scene. They can be dragged into the schedule or added with a button.
 *
 * @param props - Shots and what to do on "add".
 * @returns The list.
 */
export function OpenShots(props: OpenShotsProps) {
  const { scenes, onAdd } = props;
  return (
    <ul className="grid gap-4">
      {scenes.map(({ scene, shots }) => (
        <li key={scene.id}>
          <h3 className="mb-1 text-label text-text-secondary">
            Scene {scene.number} · {scene.setting} · {scene.timeOfDay} · {scene.locationName}
          </h3>
          <ul className="grid gap-1">
            {shots.map((shot) => (
              <OpenShot
                key={shot.id}
                shot={shot}
                onAdd={() => {
                  onAdd(shot);
                }}
              />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** Properties of {@link OpenShot}. */
interface OpenShotProps {
  /** The shot. */
  shot: ScheduledShot;
  /** Adds it at the end of the schedule. */
  onAdd: () => void;
}

/**
 * One shot. The handle is only for mouse and touch: with the keyboard, the button does the same.
 *
 * @param props - Shot and what to do on "add".
 * @returns The row.
 */
function OpenShot(props: OpenShotProps) {
  const { shot, onAdd } = props;
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: `open ${shot.id}`,
    data: { shot },
  });
  return (
    <li
      ref={setNodeRef}
      className={cn(
        'flex items-center gap-2 rounded-md border bg-surface pr-1 max-md:pl-3',
        isDragging && 'opacity-50',
      )}
    >
      <span
        {...listeners}
        aria-hidden="true"
        className="flex w-11 shrink-0 cursor-grab touch-manipulation items-center justify-center self-stretch text-text-muted select-none hover:text-text max-md:hidden"
      >
        <GripVertical strokeWidth={1.75} className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 py-2">
        <span className="font-mono text-data font-semibold">{shot.code}</span>
        <ShotSummary shot={shot} />
      </span>
      <Button
        id={`add ${shot.id}`}
        variant="ghost"
        shape="icon"
        aria-label={`Add shot ${shot.code}`}
        onClick={onAdd}
      >
        <Plus aria-hidden="true" strokeWidth={1.75} className="size-5" />
      </Button>
    </li>
  );
}

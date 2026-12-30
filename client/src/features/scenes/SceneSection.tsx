/**
 * One scene with its shots.
 *
 * @packageDocumentation
 */
import type { SceneWithShots } from '@slate/shared';
import { ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/cn';
import { countOf } from '../../lib/format';
import { ShotTable, type ListedShot } from './ShotTable';

/** Properties of {@link SceneSection}. */
export interface SceneSectionProps {
  /** The scene. */
  scene: SceneWithShots;
  /** Called to edit the scene. */
  onEdit: () => void;
  /** Called to delete the scene. */
  onDelete: () => void;
  /** Called to add a shot. */
  onAddShot: () => void;
  /** Called to edit a shot. */
  onEditShot: (shot: ListedShot) => void;
  /** Called to delete a shot. */
  onDeleteShot: (shot: ListedShot) => void;
}

/**
 * A panel headed like a slug line, "4 · EXT · DAY · Rheinboulevard", that can be folded.
 *
 * @param props - Scene and what to do with it.
 * @returns The panel.
 */
export function SceneSection(props: SceneSectionProps) {
  const { scene, onEdit, onDelete, onAddShot, onEditShot, onDeleteShot } = props;
  const [open, setOpen] = useState(true);
  const content = useId();
  const minutes = scene.shots.reduce((sum, shot) => sum + shot.estMinutes, 0);
  return (
    <li className="rounded-md border bg-surface">
      <div className="flex items-start gap-2 p-2">
        <h3 className="min-w-0 flex-1 text-h3">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={content}
            className="flex min-h-11 w-full items-center gap-2 rounded-sm px-2 py-1 text-left hover:bg-surface-sunken"
            onClick={() => {
              setOpen(!open);
            }}
          >
            <ChevronDown
              aria-hidden="true"
              strokeWidth={1.75}
              className={cn('size-5 shrink-0 transition-transform', !open && '-rotate-90')}
            />
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                Scene <span className="font-mono">{scene.number}</span>
              </span>
              <span className="rounded-sm border px-1.5 text-label">{scene.setting}</span>
              <span className="rounded-sm border px-1.5 text-label">{scene.timeOfDay}</span>
              <span className="font-medium wrap-anywhere">{scene.locationName}</span>
              <span className="text-body-sm text-text-muted">
                {countOf(scene.shots.length, 'shot')}
                {minutes > 0 && ` · ${minutes} min`}
              </span>
            </span>
          </button>
        </h3>
        <div className="flex shrink-0">
          <Button
            variant="ghost"
            shape="icon"
            aria-label={`Edit scene ${scene.number}`}
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" strokeWidth={1.75} className="size-4" />
          </Button>
          <Button
            variant="ghost"
            shape="icon"
            aria-label={`Delete scene ${scene.number}`}
            onClick={onDelete}
          >
            <Trash2 aria-hidden="true" strokeWidth={1.75} className="size-4" />
          </Button>
        </div>
      </div>
      <div id={content} hidden={!open}>
        {scene.synopsis !== null && (
          <p className="max-w-prose px-4 pb-3 wrap-anywhere whitespace-pre-line text-text-secondary">
            {scene.synopsis}
          </p>
        )}
        {scene.shots.length > 0 && (
          <ShotTable
            sceneNumber={scene.number}
            shots={scene.shots}
            onEdit={onEditShot}
            onDelete={onDeleteShot}
          />
        )}
        <div className="border-t p-2">
          <Button
            variant="ghost"
            aria-label={`Add shot to scene ${scene.number}`}
            onClick={onAddShot}
          >
            <Plus aria-hidden="true" strokeWidth={1.75} className="size-5" />
            Add shot
          </Button>
        </div>
      </div>
    </li>
  );
}

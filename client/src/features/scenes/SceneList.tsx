/**
 * Scenes and shots of a project.
 *
 * @packageDocumentation
 */
import type { SceneWithShots } from '@slate/shared';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { countOf, formatDay } from '../../lib/format';
import { SceneDialog } from './SceneDialog';
import { SceneSection } from './SceneSection';
import { ShotDialog } from './ShotDialog';
import type { ListedShot } from './ShotTable';
import { useDeleteScene, useDeleteShot, useSaveScene, useSaveShot, useScenes } from './useScenes';
import { nextSceneNumber } from './vocabulary';

/** The dialog that is open, and what it is about. */
type OpenDialog =
  | { kind: 'scene'; scene?: SceneWithShots }
  | { kind: 'deleteScene'; scene: SceneWithShots }
  | { kind: 'shot'; scene: SceneWithShots; shot?: ListedShot }
  | { kind: 'deleteShot'; shot: ListedShot };

/** Properties of {@link SceneList}. */
export interface SceneListProps {
  /** ID of the project. */
  projectId: string;
}

/**
 * The scenes in order, or what stands in for them while there are none.
 *
 * @param props - The project.
 * @returns The section.
 */
export function SceneList(props: SceneListProps) {
  const { projectId } = props;
  const scenes = useScenes(projectId);
  const saveScene = useSaveScene(projectId);
  const saveShot = useSaveShot(projectId);
  const deleteScene = useDeleteScene(projectId);
  const deleteShot = useDeleteShot(projectId);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const close = () => {
    flushSync(() => {
      setDialog(null);
    });
    // The button that opened the dialog may be gone, for example after deleting its row. Keyboard
    // users would then start again at the top of the page.
    if (document.activeElement === document.body) heading.current?.focus();
  };

  const addScene = (className?: string) => (
    <Button
      variant="primary"
      className={className}
      onClick={() => {
        setDialog({ kind: 'scene' });
      }}
    >
      <Plus aria-hidden="true" strokeWidth={1.75} className="size-5" />
      Add scene
    </Button>
  );

  return (
    <section className="mt-8">
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-4">
        <h2 ref={heading} tabIndex={-1} className="text-h2">
          Scenes and shots
        </h2>
        {scenes.data !== undefined && scenes.data.length > 0 && addScene()}
      </div>
      {scenes.isPending ? (
        <LoadingState label="Loading scenes" />
      ) : scenes.isError ? (
        <ErrorState
          title="Scenes could not be loaded"
          message={scenes.error.message}
          onRetry={() => void scenes.refetch()}
        />
      ) : scenes.data.length === 0 ? (
        <EmptyState title="No scenes yet">
          <p>Add a scene, then break it down into shots.</p>
          {addScene('mt-4')}
        </EmptyState>
      ) : (
        <ul className="grid gap-4">
          {scenes.data.map((scene) => (
            <SceneSection
              key={scene.id}
              scene={scene}
              onEdit={() => {
                setDialog({ kind: 'scene', scene });
              }}
              onDelete={() => {
                setDialog({ kind: 'deleteScene', scene });
              }}
              onAddShot={() => {
                setDialog({ kind: 'shot', scene });
              }}
              onEditShot={(shot) => {
                setDialog({ kind: 'shot', scene, shot });
              }}
              onDeleteShot={(shot) => {
                setDialog({ kind: 'deleteShot', shot });
              }}
            />
          ))}
        </ul>
      )}
      {dialog?.kind === 'scene' && (
        <SceneDialog
          scene={dialog.scene}
          suggestedNumber={nextSceneNumber((scenes.data ?? []).map(({ number }) => number))}
          onClose={close}
          onSave={async (values) => {
            await saveScene.mutateAsync({ sceneId: dialog.scene?.id, values });
            close();
          }}
        />
      )}
      {dialog?.kind === 'shot' && (
        <ShotDialog
          scene={dialog.scene}
          shot={dialog.shot}
          onClose={close}
          onSave={async (values) => {
            await saveShot.mutateAsync({
              sceneId: dialog.scene.id,
              shotId: dialog.shot?.id,
              values,
            });
          }}
        />
      )}
      {dialog?.kind === 'deleteScene' && (
        <ConfirmDialog
          title={`Delete scene ${dialog.scene.number}?`}
          action="Delete scene"
          onClose={close}
          onConfirm={async () => {
            await deleteScene.mutateAsync(dialog.scene.id);
            close();
          }}
        >
          {dialog.scene.shots.length > 0 &&
            `This also deletes its ${countOf(dialog.scene.shots.length, 'shot')}, on shoot days too. `}
          This cannot be undone.
        </ConfirmDialog>
      )}
      {dialog?.kind === 'deleteShot' && (
        <ConfirmDialog
          title={`Delete shot ${dialog.shot.code}?`}
          action="Delete shot"
          onClose={close}
          onConfirm={async () => {
            await deleteShot.mutateAsync(dialog.shot.id);
            close();
          }}
        >
          {dialog.shot.scheduledOn !== null &&
            `It is scheduled on ${formatDay(dialog.shot.scheduledOn.date)} and will be taken off that day. `}
          This cannot be undone.
        </ConfirmDialog>
      )}
    </section>
  );
}

/**
 * Asks before a project is deleted.
 *
 * @packageDocumentation
 */
import type { Project } from '@slate/shared';
import { useNavigate } from 'react-router';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { FormError } from '../../components/ui/field';
import { useDeleteProject } from './useProjects';

/** Properties of {@link DeleteProjectDialog}. */
export interface DeleteProjectDialogProps {
  /** The project to delete. */
  project: Project;
  /** Closes the dialog without deleting. */
  onClose: () => void;
}

/**
 * Says what will be lost. "Cancel" comes first, so it has the focus.
 *
 * @param props - Project and what to do on close.
 * @returns The dialog.
 */
export function DeleteProjectDialog(props: DeleteProjectDialogProps) {
  const { project, onClose } = props;
  const remove = useDeleteProject(project.id);
  const navigate = useNavigate();
  return (
    <Dialog title={`Delete “${project.title}”?`} onClose={onClose}>
      <div className="grid gap-4">
        <FormError message={remove.error?.message} />
        <p className="text-text-secondary">
          Its scenes, shots and shoot days are deleted too. This cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            pending={remove.isPending}
            onClick={() => {
              remove.mutate(undefined, {
                onSuccess: () => void navigate('/projects', { replace: true }),
              });
            }}
          >
            Delete project
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

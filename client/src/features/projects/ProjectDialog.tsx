/**
 * Dialog to create or edit a project.
 *
 * @packageDocumentation
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { createProjectSchema, type CreateProjectInput, type Project } from '@slate/shared';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { FormError, TextArea, TextField } from '../../components/ui/field';
import { showError } from '../../lib/formErrors';

/** Properties of {@link ProjectDialog}. */
export interface ProjectDialogProps {
  /** The project to edit; without it, the dialog creates one. */
  project?: Project;
  /** Saves the values; the dialog shows the error if it fails. */
  onSave: (values: CreateProjectInput) => Promise<void>;
  /** Closes the dialog without saving. */
  onClose: () => void;
}

/**
 * Title and logline.
 *
 * @param props - Project and what to do on save and close.
 * @returns The dialog.
 */
export function ProjectDialog(props: ProjectDialogProps) {
  const { project, onSave, onClose } = props;
  const form = useForm({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { title: project?.title ?? '', logline: project?.logline ?? '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSave(values);
    } catch (error) {
      showError(form, error);
    }
  });

  return (
    <Dialog title={project ? 'Edit project' : 'New project'} onClose={onClose}>
      <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
        <FormError message={errors.root?.message} />
        <TextField label="Title" error={errors.title?.message} {...form.register('title')} />
        <TextArea
          label="Logline (optional)"
          hint="The story in one or two sentences"
          error={errors.logline?.message}
          {...form.register('logline')}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" pending={isSubmitting}>
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

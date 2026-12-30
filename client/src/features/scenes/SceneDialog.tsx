/**
 * Dialog to add or edit a scene.
 *
 * @packageDocumentation
 */
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createSceneSchema,
  SCENE_SETTINGS,
  TIMES_OF_DAY,
  type CreateSceneInput,
  type Scene,
} from '@slate/shared';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { FormError, SelectField, TextArea, TextField } from '../../components/ui/field';
import { showError } from '../../lib/formErrors';
import { TIME_NAMES } from './vocabulary';

/** Properties of {@link SceneDialog}. */
export interface SceneDialogProps {
  /** The scene to edit; without it, the dialog adds one. */
  scene?: Scene | undefined;
  /** Number to suggest for a new scene. */
  suggestedNumber: string;
  /** Saves the values; the dialog shows the error if it fails. */
  onSave: (values: CreateSceneInput) => Promise<void>;
  /** Closes the dialog without saving. */
  onClose: () => void;
}

/**
 * Number, INT/EXT, time of day, location and synopsis.
 *
 * @param props - Scene and what to do on save and close.
 * @returns The dialog.
 */
export function SceneDialog(props: SceneDialogProps) {
  const { scene, suggestedNumber, onSave, onClose } = props;
  const form = useForm({
    resolver: zodResolver(createSceneSchema),
    defaultValues: {
      number: scene?.number ?? suggestedNumber,
      setting: scene?.setting ?? 'INT',
      timeOfDay: scene?.timeOfDay ?? 'DAY',
      locationName: scene?.locationName ?? '',
      synopsis: scene?.synopsis ?? '',
    },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSave(values);
    } catch (error) {
      showError(form, error, 'number');
    }
  });

  return (
    <Dialog title={scene ? `Edit scene ${scene.number}` : 'New scene'} onClose={onClose}>
      <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
        <FormError message={errors.root?.message} />
        <div className="grid grid-cols-3 items-start gap-3">
          <TextField
            label="Number"
            autoComplete="off"
            className="font-mono uppercase"
            error={errors.number?.message}
            {...form.register('number')}
          />
          <SelectField
            label="INT/EXT"
            error={errors.setting?.message}
            {...form.register('setting')}
          >
            {SCENE_SETTINGS.map((setting) => (
              <option key={setting}>{setting}</option>
            ))}
          </SelectField>
          <SelectField
            label="Time of day"
            error={errors.timeOfDay?.message}
            {...form.register('timeOfDay')}
          >
            {TIMES_OF_DAY.map((time) => (
              <option key={time} value={time}>
                {TIME_NAMES[time]}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField
          label="Location"
          autoComplete="off"
          error={errors.locationName?.message}
          {...form.register('locationName')}
        />
        <TextArea
          label="Synopsis (optional)"
          hint="What happens in this scene"
          error={errors.synopsis?.message}
          {...form.register('synopsis')}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" pending={isSubmitting}>
            {scene ? 'Save changes' : 'Add scene'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

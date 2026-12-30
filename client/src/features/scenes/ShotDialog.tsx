/**
 * Dialog to add or edit shots.
 *
 * @packageDocumentation
 */
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CAMERA_MOVEMENTS,
  createShotSchema,
  SHOT_SIZES,
  SHOT_STATUSES,
  type CreateShotInput,
  type SceneWithShots,
  type Shot,
} from '@slate/shared';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { FormError, SelectField, TextArea, TextField } from '../../components/ui/field';
import { showError } from '../../lib/formErrors';
import { MOVEMENT_NAMES, nextShotCode, SIZE_NAMES, STATUS_NAMES } from './vocabulary';

/** Properties of {@link ShotDialog}. */
export interface ShotDialogProps {
  /** The scene the shot belongs to. */
  scene: SceneWithShots;
  /** The shot to edit; without it, the dialog adds shots. */
  shot?: Shot | undefined;
  /** Saves the values; the dialog shows the error if it fails. */
  onSave: (values: CreateShotInput) => Promise<void>;
  /** Closes the dialog. */
  onClose: () => void;
}

/**
 * Reads a number field. Anything that is not a number is left to the schema to refuse.
 *
 * @param text - What was typed.
 * @returns The number, or `null` for an empty field.
 */
function toNumber(text: string | number | null | undefined): number | null {
  const typed = String(text ?? '').trim();
  return typed === '' ? null : Number(typed);
}

/**
 * Everything about a shot. A shot list is typed in one go, so the dialog can stay open for the next
 * shot, with the next code filled in.
 *
 * @param props - Scene, shot and what to do on save and close.
 * @returns The dialog.
 */
export function ShotDialog(props: ShotDialogProps) {
  const { scene, shot, onSave, onClose } = props;
  const [added, setAdded] = useState<string[]>([]);
  const usedCodes = scene.shots.map(({ code }) => code);
  const form = useForm({
    resolver: zodResolver(createShotSchema),
    defaultValues: {
      code: shot?.code ?? nextShotCode(scene.number, usedCodes),
      size: shot?.size ?? 'WS',
      lensMm: shot?.lensMm ?? null,
      movement: shot?.movement ?? 'STATIC',
      ...(shot && { estMinutes: shot.estMinutes }),
      notes: shot?.notes ?? '',
      status: shot?.status ?? 'PLANNED',
    },
  });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    // Only now: the reset form knows its fields again after it is rendered.
    if (added.length > 0) form.setFocus('code', { shouldSelect: true });
  }, [added, form]);

  /**
   * Saves the form.
   *
   * @param another - Whether to stay open for the next shot.
   * @returns The handler.
   */
  const save = (another: boolean) =>
    form.handleSubmit(async (values) => {
      try {
        await onSave(values);
        if (!another) {
          onClose();
          return;
        }
        const codes = [...added, values.code];
        setAdded(codes);
        // Neighbouring shots are alike, so only what is certainly different is cleared.
        form.reset({
          ...values,
          code: nextShotCode(scene.number, [...usedCodes, ...codes]),
          notes: '',
        });
      } catch (error) {
        showError(form, error, 'code');
      }
    });

  return (
    <Dialog
      title={shot ? `Edit shot ${shot.code}` : `New shot in scene ${scene.number}`}
      onClose={onClose}
    >
      <form noValidate onSubmit={(event) => void save(false)(event)} className="grid gap-4">
        <FormError message={errors.root?.message} />
        <p role="status" className="text-body-sm text-success empty:hidden">
          {added.length > 0 && `Added: ${added.join(', ')}`}
        </p>
        <div className="grid grid-cols-2 items-start gap-3">
          <TextField
            label="Code"
            autoComplete="off"
            className="font-mono uppercase"
            error={errors.code?.message}
            {...form.register('code')}
          />
          <TextField
            label="Minutes, with setup"
            inputMode="numeric"
            autoComplete="off"
            className="font-mono"
            error={errors.estMinutes?.message}
            {...form.register('estMinutes', { setValueAs: toNumber })}
          />
          <SelectField label="Size" error={errors.size?.message} {...form.register('size')}>
            {SHOT_SIZES.map((size) => (
              <option key={size} value={size}>
                {size === 'INSERT' ? SIZE_NAMES[size] : `${size} · ${SIZE_NAMES[size]}`}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Movement"
            error={errors.movement?.message}
            {...form.register('movement')}
          >
            {CAMERA_MOVEMENTS.map((movement) => (
              <option key={movement} value={movement}>
                {MOVEMENT_NAMES[movement]}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Lens in mm (optional)"
            inputMode="numeric"
            autoComplete="off"
            className="font-mono"
            error={errors.lensMm?.message}
            {...form.register('lensMm', { setValueAs: toNumber })}
          />
          {shot && (
            <SelectField label="Status" error={errors.status?.message} {...form.register('status')}>
              {SHOT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_NAMES[status]}
                </option>
              ))}
            </SelectField>
          )}
        </div>
        <TextArea
          label="Notes (optional)"
          error={errors.notes?.message}
          {...form.register('notes')}
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {added.length > 0 ? 'Close' : 'Cancel'}
          </Button>
          {!shot && (
            <Button pending={isSubmitting} onClick={() => void save(true)()}>
              Add and next
            </Button>
          )}
          <Button type="submit" variant="primary" pending={isSubmitting}>
            {shot ? 'Save changes' : 'Add shot'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

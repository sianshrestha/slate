/**
 * Dialog to add or edit a shoot day.
 *
 * @packageDocumentation
 */
import { zodResolver } from '@hookform/resolvers/zod';
import {
  addDays,
  createShootDaySchema,
  type CreateShootDayInput,
  type ShootDay,
} from '@slate/shared';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { FormError, TextField } from '../../components/ui/field';
import { showError } from '../../lib/formErrors';
import { PlaceField } from './PlaceField';

/** Properties of {@link DayDialog}. */
export interface DayDialogProps {
  /** The day to edit; without it, the dialog adds one. */
  day?: ShootDay;
  /** The last day of the project. A new day starts with its values and the next date. */
  previous?: ShootDay | undefined;
  /** Saves the values; the dialog shows the error if it fails. */
  onSave: (values: CreateShootDayInput) => Promise<void>;
  /** Closes the dialog without saving. */
  onClose: () => void;
}

/**
 * Date, times, meeting point and the place for sun and weather.
 *
 * @param props - Day and what to do on save and close.
 * @returns The dialog.
 */
export function DayDialog(props: DayDialogProps) {
  const { day, previous, onSave, onClose } = props;
  const start = day ?? previous;
  const form = useForm({
    resolver: zodResolver(createShootDaySchema),
    defaultValues: {
      date: day?.date ?? (previous ? addDays(previous.date, 1) : ''),
      callTime: start?.callTime ?? '08:00',
      shootingStarts: start?.shootingStarts ?? '09:00',
      plannedWrap: start?.plannedWrap ?? '',
      locationLabel: start?.locationLabel ?? '',
      ...(start && { place: start.place }),
    },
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
    <Dialog title={day ? 'Edit shoot day' : 'New shoot day'} onClose={onClose}>
      <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
        <FormError message={errors.root?.message} />
        <div className="grid grid-cols-2 items-start gap-3">
          <TextField
            label="Date"
            type="date"
            error={errors.date?.message}
            {...form.register('date')}
          />
          <TextField
            label="Call time"
            type="time"
            error={errors.callTime?.message}
            {...form.register('callTime')}
          />
          <TextField
            label="Shooting starts"
            type="time"
            error={errors.shootingStarts?.message}
            {...form.register('shootingStarts')}
          />
          <TextField
            label="Planned wrap (optional)"
            type="time"
            error={errors.plannedWrap?.message}
            {...form.register('plannedWrap', {
              setValueAs: (time: string | null) => (time === '' ? null : time),
            })}
          />
        </div>
        <TextField
          label="Meeting point"
          autoComplete="off"
          hint="Where the crew meets, as on the call sheet"
          error={errors.locationLabel?.message}
          {...form.register('locationLabel')}
        />
        <Controller
          control={form.control}
          name="place"
          render={({ field }) => (
            <PlaceField
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              error={errors.place?.message}
            />
          )}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" pending={isSubmitting}>
            {day ? 'Save changes' : 'Add shoot day'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

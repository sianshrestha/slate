/**
 * Saves the order of a shoot day.
 *
 * @packageDocumentation
 */
import { shootDayWithShotsSchema, type ScheduledShot, type ShootDayWithShots } from '@slate/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { showToast } from '../../components/ui/toast';
import { request, RequestError } from '../../lib/api';
import { conditionsKey } from '../conditions/useConditions';
import { dayKey, refreshPlans } from '../days/useDays';

/**
 * Keeps the order the user sees. A change is shown at once and saved in the background. Every save
 * contains the complete order, so changes made in quick succession are sent one after the other,
 * and only the last one decides what is shown in the end.
 *
 * @param day - The day as it is stored.
 * @returns The shots in the order to show, whether it still has to be saved, and a function that
 *   changes it.
 */
export function useOrder(day: ShootDayWithShots) {
  const client = useQueryClient();
  const key = dayKey(day.id);
  const [unsaved, setUnsaved] = useState<ScheduledShot[] | null>(null);
  // `exact`, because a shot being ticked off on set has a key that starts the same.
  const isLast = () => client.isMutating({ mutationKey: key, exact: true }) === 1;

  const { mutate } = useMutation({
    mutationKey: key,
    // Changes of the same day wait for each other.
    scope: { id: key.join(' ') },
    mutationFn: (shots: ScheduledShot[]) =>
      request(`/days/${day.id}/shots`, shootDayWithShotsSchema, {
        method: 'PUT',
        body: { shotIds: shots.map(({ id }) => id) },
      }),
    onSuccess: (saved) => {
      client.setQueryData(key, saved);
    },
    onError: (error) => {
      if (!isLast()) return;
      const reason = error instanceof RequestError ? error.message : 'Something went wrong.';
      showToast(`${reason} The change was undone.`, { failed: true });
      // The stored day may have changed elsewhere, which can be why the change was refused.
      void client.invalidateQueries({ queryKey: key });
    },
    onSettled: () => {
      if (!isLast()) return;
      setUnsaved(null);
      refreshPlans(client);
      void client.invalidateQueries({ queryKey: conditionsKey(day.id) });
    },
  });

  return {
    shots: unsaved ?? day.shots,
    isSaving: unsaved !== null,
    change: (shots: ScheduledShot[]) => {
      setUnsaved(shots);
      mutate(shots);
    },
  };
}

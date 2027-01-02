/**
 * Marks shots as done or cut.
 *
 * @packageDocumentation
 */
import { shotSchema, type ShootDayWithShots, type ShotStatus } from '@slate/shared';
import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { showToast } from '../../components/ui/toast';
import { request, RequestError } from '../../lib/api';
import { conditionsKey } from '../conditions/useConditions';
import { dayKey, refreshPlans } from '../days/useDays';

/** A mark on its way to the server. */
interface Mark {
  /** The shot. */
  shotId: string;
  /** Its new status. */
  status: ShotStatus;
  /** When it was done, by the clock of this device; the server's time replaces it. */
  doneAt: string | null;
}

/**
 * Shows every mark at once and saves it in the background. Marks that are not saved yet are laid
 * over the stored day instead of being written into it. If one fails, it simply disappears, and the
 * others stay, whatever their order.
 *
 * @param day - The day as it is stored.
 * @returns The day to show, whether something still has to be saved, and a function that marks a
 *   shot.
 */
export function useMarkShot(day: ShootDayWithShots) {
  const client = useQueryClient();
  const key = dayKey(day.id);
  const mutationKey = [...key, 'mark'];

  const { mutate } = useMutation({
    mutationKey,
    // One after the other, also after changes to the order, so the last tap on a shot wins.
    scope: { id: key.join(' ') },
    mutationFn: ({ shotId, status }: Mark) =>
      request(`/shots/${shotId}`, shotSchema, { method: 'PATCH', body: { status } }),
    onSuccess: async (saved) => {
      // An answer that was asked for before the change would bring the old status back.
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<ShootDayWithShots>(
        key,
        (stored) =>
          stored && {
            ...stored,
            shots: stored.shots.map((shot) =>
              shot.id === saved.id ? { ...shot, ...saved } : shot,
            ),
          },
      );
    },
    onError: (error) => {
      const reason = error instanceof RequestError ? error.message : 'Something went wrong.';
      showToast(`${reason} The shot was not marked.`, { failed: true });
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey }) > 1) return;
      refreshPlans(client);
      // Cut shots are not checked against light and weather.
      void client.invalidateQueries({ queryKey: conditionsKey(day.id) });
      void client.invalidateQueries({ queryKey: key });
    },
  });

  const marks = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: (mutation) => mutation.state.variables as Mark,
  });

  return {
    day: {
      ...day,
      shots: day.shots.map((shot) => {
        const mark = marks.findLast(({ shotId }) => shotId === shot.id);
        return mark ? { ...shot, status: mark.status, doneAt: mark.doneAt } : shot;
      }),
    },
    isSaving: marks.length > 0,
    mark: (shotId: string, status: ShotStatus) => {
      const doneAt = status === 'DONE' ? new Date().toISOString() : null;
      mutate({ shotId, status, doneAt });
    },
  };
}

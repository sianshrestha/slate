/**
 * Loads and changes shoot days, and searches places.
 *
 * @packageDocumentation
 */
import {
  placeSchema,
  shootDaySchema,
  shootDaySummarySchema,
  shootDayWithShotsSchema,
  type CreateShootDayInput,
  type Place,
  type ShootDaySummary,
  type ShootDayWithShots,
} from '@slate/shared';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '../../lib/api';
import { conditionsKey } from '../conditions/useConditions';

/**
 * Where the cache keeps a shoot day with its shots.
 *
 * @param dayId - ID of the day.
 * @returns The key.
 */
export const dayKey = (dayId: string) => ['day', dayId];

/**
 * Marks everything as out of date that shows which shots are planned when.
 *
 * @param client - The cache.
 */
export function refreshPlans(client: QueryClient): void {
  for (const key of ['projects', 'days', 'scenes']) {
    void client.invalidateQueries({ queryKey: [key] });
  }
}

/**
 * Loads the shoot days of a project.
 *
 * @param projectId - ID of the project.
 * @returns State and result of the query.
 */
export function useDays(projectId: string): UseQueryResult<ShootDaySummary[]> {
  return useQuery({
    queryKey: ['days', projectId],
    queryFn: ({ signal }) =>
      request(`/projects/${encodeURIComponent(projectId)}/days`, z.array(shootDaySummarySchema), {
        signal,
      }),
  });
}

/**
 * Loads a shoot day with its shots in shooting order.
 *
 * @param dayId - ID of the day.
 * @returns State and result of the query.
 */
export function useDay(dayId: string): UseQueryResult<ShootDayWithShots> {
  return useQuery({
    queryKey: dayKey(dayId),
    queryFn: ({ signal }) =>
      request(`/days/${encodeURIComponent(dayId)}`, shootDayWithShotsSchema, { signal }),
  });
}

/**
 * Adds a shoot day.
 *
 * @param projectId - ID of the project.
 * @returns The mutation.
 */
export function useCreateDay(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateShootDayInput) =>
      request(`/projects/${encodeURIComponent(projectId)}/days`, shootDaySchema, {
        method: 'POST',
        body,
      }),
    onSuccess: () => {
      refreshPlans(client);
    },
  });
}

/**
 * Changes a shoot day.
 *
 * @param dayId - ID of the day.
 * @returns The mutation; it ends when the day is loaded again.
 */
export function useUpdateDay(dayId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateShootDayInput) =>
      request(`/days/${dayId}`, shootDaySchema, { method: 'PATCH', body }),
    onSuccess: async () => {
      refreshPlans(client);
      void client.invalidateQueries({ queryKey: conditionsKey(dayId) });
      await client.invalidateQueries({ queryKey: dayKey(dayId) });
    },
  });
}

/**
 * Deletes a shoot day. Its shots stay in their scenes.
 *
 * @param dayId - ID of the day.
 * @returns The mutation.
 */
export function useDeleteDay(dayId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request(`/days/${dayId}`, z.undefined(), { method: 'DELETE' }),
    onSuccess: () => {
      refreshPlans(client);
    },
  });
}

/**
 * Searches places by name.
 *
 * @param query - What the user typed; fewer than two characters are not searched.
 * @returns State and result of the query.
 */
export function usePlaces(query: string): UseQueryResult<Place[]> {
  return useQuery({
    queryKey: ['places', query],
    queryFn: ({ signal }) =>
      request(`/places?${new URLSearchParams({ q: query }).toString()}`, z.array(placeSchema), {
        signal,
      }),
    enabled: query.length >= 2,
    // Towns do not move.
    staleTime: Infinity,
  });
}

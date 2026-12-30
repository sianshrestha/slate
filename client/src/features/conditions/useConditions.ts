/**
 * Loads the light, weather and warnings of a shoot day.
 *
 * @packageDocumentation
 */
import { dayConditionsSchema, type DayConditions } from '@slate/shared';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { request } from '../../lib/api';

/**
 * Where the cache keeps the conditions of a day. They depend on its order, times and place.
 *
 * @param dayId - ID of the day.
 * @returns The key.
 */
export const conditionsKey = (dayId: string) => ['conditions', dayId];

/**
 * Loads the conditions of a day, as it is stored.
 *
 * @param dayId - ID of the day.
 * @returns State and result of the query.
 */
export function useConditions(dayId: string): UseQueryResult<DayConditions> {
  return useQuery({
    queryKey: conditionsKey(dayId),
    queryFn: ({ signal }) =>
      request(`/days/${encodeURIComponent(dayId)}/conditions`, dayConditionsSchema, { signal }),
  });
}

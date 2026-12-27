/**
 * Loads projects.
 *
 * @packageDocumentation
 */
import { projectSummarySchema, type ProjectSummary } from '@slate/shared';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '../../lib/api';

/**
 * Loads the user's projects.
 *
 * @returns State and result of the query.
 */
export function useProjects(): UseQueryResult<ProjectSummary[]> {
  return useQuery({
    queryKey: ['projects'],
    queryFn: ({ signal }) => request('/projects', z.array(projectSummarySchema), { signal }),
  });
}

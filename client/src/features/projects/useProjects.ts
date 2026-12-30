/**
 * Loads and changes projects.
 *
 * @packageDocumentation
 */
import {
  projectSchema,
  projectSummarySchema,
  type CreateProjectInput,
  type Project,
  type ProjectSummary,
  type UpdateProjectInput,
} from '@slate/shared';
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '../../lib/api';

const LIST_KEY = ['projects'];
const keyOf = (projectId: string) => ['project', projectId];
const pathOf = (projectId: string) => `/projects/${encodeURIComponent(projectId)}`;

/**
 * Loads the user's projects.
 *
 * @returns State and result of the query.
 */
export function useProjects(): UseQueryResult<ProjectSummary[]> {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: ({ signal }) => request('/projects', z.array(projectSummarySchema), { signal }),
  });
}

/**
 * Loads one project.
 *
 * @param projectId - ID of the project.
 * @returns State and result of the query.
 */
export function useProject(projectId: string): UseQueryResult<Project> {
  return useQuery({
    queryKey: keyOf(projectId),
    queryFn: ({ signal }) => request(pathOf(projectId), projectSchema, { signal }),
  });
}

/**
 * Creates a project.
 *
 * @returns The mutation.
 */
export function useCreateProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateProjectInput) =>
      request('/projects', projectSchema, { method: 'POST', body }),
    onSuccess: (project) => {
      client.setQueryData(keyOf(project.id), project);
      void client.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}

/**
 * Changes a project.
 *
 * @param projectId - ID of the project.
 * @returns The mutation.
 */
export function useUpdateProject(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateProjectInput) =>
      request(pathOf(projectId), projectSchema, { method: 'PATCH', body }),
    onSuccess: (project) => {
      client.setQueryData(keyOf(projectId), project);
      void client.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}

/**
 * Deletes a project with everything in it.
 *
 * @param projectId - ID of the project.
 * @returns The mutation.
 */
export function useDeleteProject(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request(pathOf(projectId), z.undefined(), { method: 'DELETE' }),
    onSuccess: () => {
      // Take it out of the list at once, so it does not flash up before the list is loaded again.
      client.setQueryData<ProjectSummary[]>(LIST_KEY, (list) =>
        list?.filter((project) => project.id !== projectId),
      );
      void client.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}

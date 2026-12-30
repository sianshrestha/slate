/**
 * Loads and changes the scenes and shots of a project.
 *
 * @packageDocumentation
 */
import {
  sceneSchema,
  sceneWithShotsSchema,
  shotSchema,
  type CreateSceneInput,
  type CreateShotInput,
  type SceneWithShots,
} from '@slate/shared';
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '../../lib/api';

const keyOf = (projectId: string) => ['scenes', projectId];

/**
 * Loads the scenes of a project with their shots.
 *
 * @param projectId - ID of the project.
 * @returns State and result of the query.
 */
export function useScenes(projectId: string): UseQueryResult<SceneWithShots[]> {
  return useQuery({
    queryKey: keyOf(projectId),
    queryFn: ({ signal }) =>
      request(`/projects/${encodeURIComponent(projectId)}/scenes`, z.array(sceneWithShotsSchema), {
        signal,
      }),
  });
}

/**
 * A change to scenes or shots. It ends when the list is loaded again, because the API decides the
 * order.
 *
 * @param projectId - ID of the project.
 * @param mutationFn - Sends the change.
 * @returns The mutation.
 */
function useChange<Variables>(
  projectId: string,
  mutationFn: (variables: Variables) => Promise<unknown>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      // Projects and shoot days show the number of shots, the planner their times,
      // and the warnings depend on both.
      for (const key of ['projects', 'days', 'day', 'conditions']) {
        void client.invalidateQueries({ queryKey: [key] });
      }
      await client.invalidateQueries({ queryKey: keyOf(projectId) });
    },
  });
}

/** A scene to save. */
export interface SaveScene {
  /** ID of the scene to change; without it, a scene is added. */
  sceneId?: string | undefined;
  /** The new values. */
  values: CreateSceneInput;
}

/**
 * Adds or changes a scene.
 *
 * @param projectId - ID of the project.
 * @returns The mutation.
 */
export function useSaveScene(projectId: string) {
  return useChange(projectId, ({ sceneId, values }: SaveScene) =>
    sceneId === undefined
      ? request(`/projects/${encodeURIComponent(projectId)}/scenes`, sceneSchema, {
          method: 'POST',
          body: values,
        })
      : request(`/scenes/${sceneId}`, sceneSchema, { method: 'PATCH', body: values }),
  );
}

/** A shot to save. */
export interface SaveShot {
  /** ID of the scene the shot belongs to. */
  sceneId: string;
  /** ID of the shot to change; without it, a shot is added. */
  shotId?: string | undefined;
  /** The new values. */
  values: CreateShotInput;
}

/**
 * Adds or changes a shot.
 *
 * @param projectId - ID of the project.
 * @returns The mutation.
 */
export function useSaveShot(projectId: string) {
  return useChange(projectId, ({ sceneId, shotId, values }: SaveShot) =>
    shotId === undefined
      ? request(`/scenes/${sceneId}/shots`, shotSchema, { method: 'POST', body: values })
      : request(`/shots/${shotId}`, shotSchema, { method: 'PATCH', body: values }),
  );
}

/**
 * Deletes a scene with its shots.
 *
 * @param projectId - ID of the project.
 * @returns The mutation, called with the ID of the scene.
 */
export function useDeleteScene(projectId: string) {
  return useChange(projectId, (sceneId: string) =>
    request(`/scenes/${sceneId}`, z.undefined(), { method: 'DELETE' }),
  );
}

/**
 * Deletes a shot.
 *
 * @param projectId - ID of the project.
 * @returns The mutation, called with the ID of the shot.
 */
export function useDeleteShot(projectId: string) {
  return useChange(projectId, (shotId: string) =>
    request(`/shots/${shotId}`, z.undefined(), { method: 'DELETE' }),
  );
}

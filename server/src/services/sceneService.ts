/**
 * Scene operations.
 *
 * @packageDocumentation
 */
import {
  compareSlateCodes,
  type CreateSceneInput,
  type Scene,
  type SceneWithShots,
  type UpdateSceneInput,
} from '@slate/shared';
import { isUniqueViolation } from '../db/errors.js';
import { ConflictError, NotFoundError } from '../errors.js';
import type { SceneRepository } from '../repositories/sceneRepository.js';
import type { ShotRepository } from '../repositories/shotRepository.js';
import type { Ownership } from './ownership.js';
import { toShot } from './shotService.js';

/** Scene operations on behalf of a user. Data of other users is reported as not found. */
export interface SceneService {
  /** Lists a project's scenes by number, each with its shots by code. */
  list: (userId: string, projectId: string) => Promise<SceneWithShots[]>;
  /** Adds a scene; throws {@link ConflictError} if the number is taken in the project. */
  create: (userId: string, projectId: string, input: CreateSceneInput) => Promise<Scene>;
  /** Changes the given fields; throws {@link ConflictError} if the new number is taken. */
  update: (userId: string, sceneId: string, changes: UpdateSceneInput) => Promise<Scene>;
  /** Deletes the scene with its shots. */
  remove: (userId: string, sceneId: string) => Promise<void>;
}

/**
 * Creates the scene service.
 *
 * @param scenes - Scene repository.
 * @param shots - Shot repository.
 * @param owned - Ownership checks.
 * @returns The service.
 */
export function createSceneService(
  scenes: SceneRepository,
  shots: Pick<ShotRepository, 'listByProject'>,
  owned: Ownership,
): SceneService {
  return {
    async list(userId, projectId) {
      await owned.project(userId, projectId);
      const [sceneRows, shotRows] = await Promise.all([
        scenes.listByProject(projectId),
        shots.listByProject(projectId),
      ]);
      const shotsByScene = new Map<string, SceneWithShots['shots']>(
        sceneRows.map((scene) => [scene.id, []]),
      );
      for (const shot of shotRows.sort((a, b) => compareSlateCodes(a.code, b.code))) {
        shotsByScene.get(shot.sceneId)?.push(toShot(shot));
      }
      return sceneRows
        .sort((a, b) => compareSlateCodes(a.number, b.number))
        .map((scene) => ({ ...scene, shots: shotsByScene.get(scene.id) ?? [] }));
    },
    async create(userId, projectId, input) {
      await owned.project(userId, projectId);
      return withUniqueNumber(input.number, () => scenes.insert({ ...input, projectId }));
    },
    async update(userId, sceneId, changes) {
      await owned.scene(userId, sceneId);
      const scene = await withUniqueNumber(changes.number, () => scenes.update(sceneId, changes));
      if (!scene) throw new NotFoundError('Scene not found.');
      return scene;
    },
    async remove(userId, sceneId) {
      await owned.scene(userId, sceneId);
      await scenes.remove(sceneId);
    },
  };
}

/**
 * Runs a write and turns a duplicate scene number into a {@link ConflictError}.
 *
 * @param number - The number being written, for the message.
 * @param write - The database operation.
 * @returns The result of the operation.
 */
async function withUniqueNumber<T>(number: string | undefined, write: () => Promise<T>) {
  try {
    return await write();
  } catch (error: unknown) {
    if (isUniqueViolation(error, 'scenes_project_number_unique')) {
      throw new ConflictError(`Scene ${number} already exists in this project.`);
    }
    throw error;
  }
}

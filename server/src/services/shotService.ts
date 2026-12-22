/**
 * Shot operations.
 *
 * @packageDocumentation
 */
import type { CreateShotInput, Shot, UpdateShotInput } from '@slate/shared';
import { isUniqueViolation } from '../db/errors.js';
import { ConflictError, NotFoundError } from '../errors.js';
import type { ShotRepository } from '../repositories/shotRepository.js';
import type { Ownership } from './ownership.js';

/** Shot operations on behalf of a user. Data of other users is reported as not found. */
export interface ShotService {
  /** Adds a shot; throws {@link ConflictError} if the code is taken in the scene. */
  create: (userId: string, sceneId: string, input: CreateShotInput) => Promise<Shot>;
  /** Changes the given fields; throws {@link ConflictError} if the new code is taken. */
  update: (userId: string, shotId: string, changes: UpdateShotInput) => Promise<Shot>;
  /** Deletes the shot. */
  remove: (userId: string, shotId: string) => Promise<void>;
}

/**
 * Creates the shot service.
 *
 * @param shots - Shot repository.
 * @param owned - Ownership checks.
 * @returns The service.
 */
export function createShotService(shots: ShotRepository, owned: Ownership): ShotService {
  return {
    async create(userId, sceneId, input) {
      await owned.scene(userId, sceneId);
      return withUniqueCode(input.code, () => shots.insert({ ...input, sceneId }));
    },
    async update(userId, shotId, changes) {
      await owned.shot(userId, shotId);
      const shot = await withUniqueCode(changes.code, () => shots.update(shotId, changes));
      if (!shot) throw new NotFoundError('Shot not found.');
      return shot;
    },
    async remove(userId, shotId) {
      await owned.shot(userId, shotId);
      await shots.remove(shotId);
    },
  };
}

/**
 * Runs a write and turns a duplicate shot code into a {@link ConflictError}.
 *
 * @param code - The code being written, for the message.
 * @param write - The database operation.
 * @returns The result of the operation.
 */
async function withUniqueCode<T>(code: string | undefined, write: () => Promise<T>) {
  try {
    return await write();
  } catch (error: unknown) {
    if (isUniqueViolation(error, 'shots_scene_code_unique')) {
      throw new ConflictError(`Shot ${code} already exists in this scene.`);
    }
    throw error;
  }
}

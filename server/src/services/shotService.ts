/**
 * Shot operations.
 *
 * @packageDocumentation
 */
import type { CreateShotInput, Shot, UpdateShotInput } from '@slate/shared';
import { isUniqueViolation } from '../db/errors.js';
import { ConflictError, NotFoundError } from '../errors.js';
import type { ShotRepository, ShotRow } from '../repositories/shotRepository.js';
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
      const doneAt = input.status === 'DONE' ? new Date() : null;
      const shot = await withUniqueCode(input.code, () =>
        shots.insert({ ...input, doneAt, sceneId }),
      );
      return toShot(shot);
    },
    async update(userId, shotId, changes) {
      const { status } = await owned.shot(userId, shotId);
      // Editing a shot that is done sends its status again; the time must survive that.
      const isNewStatus = changes.status !== undefined && changes.status !== status;
      const doneAt = changes.status === 'DONE' ? new Date() : null;
      const shot = await withUniqueCode(changes.code, () =>
        shots.update(shotId, { ...changes, ...(isNewStatus && { doneAt }) }),
      );
      if (!shot) throw new NotFoundError('Shot not found.');
      return toShot(shot);
    },
    async remove(userId, shotId) {
      await owned.shot(userId, shotId);
      await shots.remove(shotId);
    },
  };
}

/**
 * Converts a stored shot to the shape of the API.
 *
 * @param row - The stored shot, possibly with more fields, which are kept.
 * @returns The shot with its time as text.
 */
export function toShot<Row extends ShotRow>(row: Row) {
  return { ...row, doneAt: row.doneAt?.toISOString() ?? null };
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

/**
 * Ownership checks. Every service loads project data through these functions, so there is one
 * place that decides who may see what.
 *
 * @packageDocumentation
 */
import { NotFoundError } from '../errors.js';
import type { ProjectRepository, ProjectRow } from '../repositories/projectRepository.js';
import type { SceneRepository, SceneRow } from '../repositories/sceneRepository.js';
import type { ShootDayRepository, ShootDayRow } from '../repositories/shootDayRepository.js';
import type { ShotRepository, ShotRow } from '../repositories/shotRepository.js';

/**
 * Loads data only for its owner. Something that belongs to another user is reported as not found,
 * exactly like something that does not exist, so the answer never confirms that an ID is in use.
 */
export interface Ownership {
  /** Returns the user's project; throws {@link NotFoundError} otherwise. */
  project: (userId: string, projectId: string) => Promise<ProjectRow>;
  /** Returns a scene of one of the user's projects; throws {@link NotFoundError} otherwise. */
  scene: (userId: string, sceneId: string) => Promise<SceneRow>;
  /** Returns a shot of one of the user's projects; throws {@link NotFoundError} otherwise. */
  shot: (userId: string, shotId: string) => Promise<ShotRow>;
  /** Returns a shoot day of one of the user's projects; throws {@link NotFoundError} otherwise. */
  day: (userId: string, dayId: string) => Promise<ShootDayRow>;
}

/**
 * Creates the ownership checks.
 *
 * @param projects - Project repository.
 * @param scenes - Scene repository.
 * @param shots - Shot repository.
 * @param days - Shoot day repository.
 * @returns The checks.
 */
export function createOwnership(
  projects: Pick<ProjectRepository, 'findById'>,
  scenes: Pick<SceneRepository, 'findWithOwner'>,
  shots: Pick<ShotRepository, 'findWithOwner'>,
  days: Pick<ShootDayRepository, 'findWithOwner'>,
): Ownership {
  return {
    async project(userId, projectId) {
      const project = await projects.findById(projectId);
      if (project?.ownerId !== userId) throw new NotFoundError('Project not found.');
      return project;
    },
    async scene(userId, sceneId) {
      const found = await scenes.findWithOwner(sceneId);
      if (found?.ownerId !== userId) throw new NotFoundError('Scene not found.');
      return found.scene;
    },
    async shot(userId, shotId) {
      const found = await shots.findWithOwner(shotId);
      if (found?.ownerId !== userId) throw new NotFoundError('Shot not found.');
      return found.shot;
    },
    async day(userId, dayId) {
      const found = await days.findWithOwner(dayId);
      if (found?.ownerId !== userId) throw new NotFoundError('Shoot day not found.');
      return found.day;
    },
  };
}

/**
 * Project operations.
 *
 * @packageDocumentation
 */
import type {
  CreateProjectInput,
  Project,
  ProjectSummary,
  UpdateProjectInput,
} from '@slate/shared';
import { localDate } from '../domain/localDate.js';
import { NotFoundError } from '../errors.js';
import type { ProjectRepository, ProjectRow } from '../repositories/projectRepository.js';
import type { ShootDayRepository } from '../repositories/shootDayRepository.js';
import type { Ownership } from './ownership.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Project operations on behalf of a user. Projects of other users are reported as not found. */
export interface ProjectService {
  /** Lists the user's projects, newest first. */
  list: (userId: string) => Promise<ProjectSummary[]>;
  /** Creates a project owned by the user. */
  create: (userId: string, input: CreateProjectInput) => Promise<Project>;
  /** Returns one project. */
  get: (userId: string, projectId: string) => Promise<Project>;
  /** Changes the given fields. */
  update: (userId: string, projectId: string, changes: UpdateProjectInput) => Promise<Project>;
  /** Deletes the project with everything in it. */
  remove: (userId: string, projectId: string) => Promise<void>;
}

/**
 * Creates the project service.
 *
 * @param projects - Project repository.
 * @param days - Shoot day repository.
 * @param owned - Ownership checks.
 * @param clock - Returns the current time.
 * @returns The service.
 */
export function createProjectService(
  projects: ProjectRepository,
  days: Pick<ShootDayRepository, 'listDatesByOwner'>,
  owned: Ownership,
  clock: () => Date,
): ProjectService {
  return {
    async list(userId) {
      const now = clock();
      // "Today" depends on each day's timezone, so start a day early and decide per shoot day.
      const yesterday = new Date(now.getTime() - DAY_MS).toISOString().slice(0, 10);
      const [rows, dates] = await Promise.all([
        projects.listByOwner(userId),
        days.listDatesByOwner(userId, yesterday),
      ]);
      const upcoming = dates.filter((day) => day.date >= localDate(now, day.timezone));
      return rows.map((row) => ({
        ...toProject(row),
        shotCount: row.shotCount,
        nextShootDate: upcoming.find((day) => day.projectId === row.id)?.date ?? null,
      }));
    },
    async create(userId, { title, logline }) {
      return toProject(await projects.insert({ ownerId: userId, title, logline }));
    },
    async get(userId, projectId) {
      return toProject(await owned.project(userId, projectId));
    },
    async update(userId, projectId, changes) {
      await owned.project(userId, projectId);
      const row = await projects.update(projectId, changes);
      if (!row) throw new NotFoundError('Project not found.');
      return toProject(row);
    },
    async remove(userId, projectId) {
      await owned.project(userId, projectId);
      await projects.remove(projectId);
    },
  };
}

/**
 * Converts a stored project to its API form.
 *
 * @param row - The stored project.
 * @returns The project as the API returns it.
 */
function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    title: row.title,
    logline: row.logline,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

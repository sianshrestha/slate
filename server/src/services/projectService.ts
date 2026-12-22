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
import { NotFoundError } from '../errors.js';
import type { ProjectRepository, ProjectRow } from '../repositories/projectRepository.js';
import type { Ownership } from './ownership.js';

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
 * @param owned - Ownership checks.
 * @returns The service.
 */
export function createProjectService(
  projects: ProjectRepository,
  owned: Ownership,
): ProjectService {
  return {
    async list(userId) {
      const rows = await projects.listByOwner(userId);
      return rows.map((row) => ({ ...toProject(row), shotCount: row.shotCount }));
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

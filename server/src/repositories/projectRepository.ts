/**
 * Database access for projects.
 *
 * @packageDocumentation
 */
import { count, desc, eq, getTableColumns } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { projects, scenes, shots } from '../db/schema.js';

/** A stored project. */
export type ProjectRow = typeof projects.$inferSelect;
/** Values for a new project. */
export type NewProject = Pick<typeof projects.$inferInsert, 'ownerId' | 'title' | 'logline'>;
/** Columns of a project that can be changed. */
export type ProjectChanges = Partial<Pick<NewProject, 'title' | 'logline'>>;

/** Reads and writes projects. */
export interface ProjectRepository {
  /** Lists a user's projects with their number of shots, newest first. */
  listByOwner: (ownerId: string) => Promise<(ProjectRow & { shotCount: number })[]>;
  /** Finds a project by ID, whoever owns it. */
  findById: (id: string) => Promise<ProjectRow | undefined>;
  /** Inserts a project. */
  insert: (project: NewProject) => Promise<ProjectRow>;
  /** Changes a project; `undefined` if it no longer exists. */
  update: (id: string, changes: ProjectChanges) => Promise<ProjectRow | undefined>;
  /** Deletes a project with its scenes, shots and shoot days. */
  remove: (id: string) => Promise<void>;
}

/**
 * Creates the project repository.
 *
 * @param db - Database to use.
 * @returns The repository.
 */
export function createProjectRepository(db: Database): ProjectRepository {
  return {
    listByOwner(ownerId) {
      return db
        .select({ ...getTableColumns(projects), shotCount: count(shots.id) })
        .from(projects)
        .leftJoin(scenes, eq(scenes.projectId, projects.id))
        .leftJoin(shots, eq(shots.sceneId, scenes.id))
        .where(eq(projects.ownerId, ownerId))
        .groupBy(projects.id)
        .orderBy(desc(projects.createdAt), projects.id);
    },
    async findById(id) {
      const [row] = await db.select().from(projects).where(eq(projects.id, id));
      return row;
    },
    async insert(project) {
      const [row] = await db.insert(projects).values(project).returning();
      return row!;
    },
    async update(id, changes) {
      const [row] = await db.update(projects).set(changes).where(eq(projects.id, id)).returning();
      return row;
    },
    async remove(id) {
      await db.delete(projects).where(eq(projects.id, id));
    },
  };
}

/**
 * Database access for scenes.
 *
 * @packageDocumentation
 */
import { eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { projects, scenes } from '../db/schema.js';

/** A stored scene. */
export type SceneRow = typeof scenes.$inferSelect;
/** Values for a new scene. */
export type NewScene = Omit<typeof scenes.$inferInsert, 'id'>;
/** Columns of a scene that can be changed. */
export type SceneChanges = Partial<Omit<NewScene, 'projectId'>>;

/** Reads and writes scenes. */
export interface SceneRepository {
  /** Lists the scenes of a project, in no particular order. */
  listByProject: (projectId: string) => Promise<SceneRow[]>;
  /** Finds a scene by ID, together with the user who owns its project. */
  findWithOwner: (id: string) => Promise<{ scene: SceneRow; ownerId: string } | undefined>;
  /** Inserts a scene; rejects with a unique violation if its number is taken. */
  insert: (scene: NewScene) => Promise<SceneRow>;
  /** Changes a scene; `undefined` if it no longer exists. */
  update: (id: string, changes: SceneChanges) => Promise<SceneRow | undefined>;
  /** Deletes a scene with its shots. */
  remove: (id: string) => Promise<void>;
}

/**
 * Creates the scene repository.
 *
 * @param db - Database to use.
 * @returns The repository.
 */
export function createSceneRepository(db: Database): SceneRepository {
  return {
    listByProject(projectId) {
      return db.select().from(scenes).where(eq(scenes.projectId, projectId));
    },
    async findWithOwner(id) {
      const [row] = await db
        .select({ scene: scenes, ownerId: projects.ownerId })
        .from(scenes)
        .innerJoin(projects, eq(projects.id, scenes.projectId))
        .where(eq(scenes.id, id));
      return row;
    },
    async insert(scene) {
      const [row] = await db.insert(scenes).values(scene).returning();
      return row!;
    },
    async update(id, changes) {
      const [row] = await db.update(scenes).set(changes).where(eq(scenes.id, id)).returning();
      return row;
    },
    async remove(id) {
      await db.delete(scenes).where(eq(scenes.id, id));
    },
  };
}

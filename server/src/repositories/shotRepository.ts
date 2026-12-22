/**
 * Database access for shots.
 *
 * @packageDocumentation
 */
import { eq, getTableColumns } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { projects, scenes, shots } from '../db/schema.js';

/** A stored shot. */
export type ShotRow = typeof shots.$inferSelect;
/** Values for a new shot. */
export type NewShot = Omit<typeof shots.$inferInsert, 'id'>;
/** Columns of a shot that can be changed. */
export type ShotChanges = Partial<Omit<NewShot, 'sceneId'>>;

/** Reads and writes shots. */
export interface ShotRepository {
  /** Lists the shots of all scenes of a project, in no particular order. */
  listByProject: (projectId: string) => Promise<ShotRow[]>;
  /** Finds a shot by ID, together with the user who owns its project. */
  findWithOwner: (id: string) => Promise<{ shot: ShotRow; ownerId: string } | undefined>;
  /** Inserts a shot; rejects with a unique violation if its code is taken in the scene. */
  insert: (shot: NewShot) => Promise<ShotRow>;
  /** Changes a shot; `undefined` if it no longer exists. */
  update: (id: string, changes: ShotChanges) => Promise<ShotRow | undefined>;
  /** Deletes a shot and takes it off the schedule. */
  remove: (id: string) => Promise<void>;
}

/**
 * Creates the shot repository.
 *
 * @param db - Database to use.
 * @returns The repository.
 */
export function createShotRepository(db: Database): ShotRepository {
  return {
    listByProject(projectId) {
      return db
        .select(getTableColumns(shots))
        .from(shots)
        .innerJoin(scenes, eq(scenes.id, shots.sceneId))
        .where(eq(scenes.projectId, projectId));
    },
    async findWithOwner(id) {
      const [row] = await db
        .select({ shot: shots, ownerId: projects.ownerId })
        .from(shots)
        .innerJoin(scenes, eq(scenes.id, shots.sceneId))
        .innerJoin(projects, eq(projects.id, scenes.projectId))
        .where(eq(shots.id, id));
      return row;
    },
    async insert(shot) {
      const [row] = await db.insert(shots).values(shot).returning();
      return row!;
    },
    async update(id, changes) {
      const [row] = await db.update(shots).set(changes).where(eq(shots.id, id)).returning();
      return row;
    },
    async remove(id) {
      await db.delete(shots).where(eq(shots.id, id));
    },
  };
}

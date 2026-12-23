/**
 * Database access for shoot days and their order of shots.
 *
 * @packageDocumentation
 */
import { and, asc, count, eq, getTableColumns, gte, inArray } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { dayShots, projects, scenes, shootDays, shots } from '../db/schema.js';
import type { SceneRow } from './sceneRepository.js';
import type { ShotRow } from './shotRepository.js';

/** A stored shoot day. */
export type ShootDayRow = typeof shootDays.$inferSelect;
/** Values for a new shoot day. */
export type NewShootDay = Omit<typeof shootDays.$inferInsert, 'id' | 'shareToken'>;
/** Columns of a shoot day that can be changed. */
export type ShootDayChanges = Partial<Omit<NewShootDay, 'projectId'>>;
/** Result of {@link ShootDayRepository.replaceShots}. */
export type ReplaceResult = 'replaced' | 'day-missing' | 'shot-not-in-project';

/** Reads and writes shoot days. */
export interface ShootDayRepository {
  /** Lists a project's days with their number of shots, in calendar order. */
  listByProject: (projectId: string) => Promise<(ShootDayRow & { shotCount: number })[]>;
  /** Lists date and timezone of a user's days on or after a date, in calendar order. */
  listDatesByOwner: (
    ownerId: string,
    fromDate: string,
  ) => Promise<Pick<ShootDayRow, 'projectId' | 'date' | 'timezone'>[]>;
  /** Finds a day by ID, together with the user who owns its project. */
  findWithOwner: (id: string) => Promise<{ day: ShootDayRow; ownerId: string } | undefined>;
  /** Lists a day's shots with their scenes, in shooting order. */
  listShots: (id: string) => Promise<{ shot: ShotRow; scene: SceneRow }[]>;
  /** Inserts a day. */
  insert: (day: NewShootDay) => Promise<ShootDayRow>;
  /** Changes a day; `undefined` if it no longer exists. */
  update: (id: string, changes: ShootDayChanges) => Promise<ShootDayRow | undefined>;
  /** Deletes a day. Its shots stay in the project, unscheduled. */
  remove: (id: string) => Promise<void>;
  /**
   * Replaces the complete order of a day in one transaction (ADR-0015). Changes nothing unless the
   * result is `replaced`; rejects with a unique violation if a shot is scheduled on another day.
   */
  replaceShots: (id: string, shotIds: string[]) => Promise<ReplaceResult>;
}

/**
 * Creates the shoot day repository.
 *
 * @param db - Database to use.
 * @returns The repository.
 */
export function createShootDayRepository(db: Database): ShootDayRepository {
  return {
    listByProject(projectId) {
      return db
        .select({ ...getTableColumns(shootDays), shotCount: count(dayShots.shotId) })
        .from(shootDays)
        .leftJoin(dayShots, eq(dayShots.shootDayId, shootDays.id))
        .where(eq(shootDays.projectId, projectId))
        .groupBy(shootDays.id)
        .orderBy(asc(shootDays.date), asc(shootDays.callTime), shootDays.id);
    },
    listDatesByOwner(ownerId, fromDate) {
      return db
        .select({
          projectId: shootDays.projectId,
          date: shootDays.date,
          timezone: shootDays.timezone,
        })
        .from(shootDays)
        .innerJoin(projects, eq(projects.id, shootDays.projectId))
        .where(and(eq(projects.ownerId, ownerId), gte(shootDays.date, fromDate)))
        .orderBy(asc(shootDays.date));
    },
    async findWithOwner(id) {
      const [row] = await db
        .select({ day: shootDays, ownerId: projects.ownerId })
        .from(shootDays)
        .innerJoin(projects, eq(projects.id, shootDays.projectId))
        .where(eq(shootDays.id, id));
      return row;
    },
    listShots(id) {
      return db
        .select({ shot: shots, scene: scenes })
        .from(dayShots)
        .innerJoin(shots, eq(shots.id, dayShots.shotId))
        .innerJoin(scenes, eq(scenes.id, shots.sceneId))
        .where(eq(dayShots.shootDayId, id))
        .orderBy(asc(dayShots.position));
    },
    async insert(day) {
      const [row] = await db.insert(shootDays).values(day).returning();
      return row!;
    },
    async update(id, changes) {
      const [row] = await db.update(shootDays).set(changes).where(eq(shootDays.id, id)).returning();
      return row;
    },
    async remove(id) {
      await db.delete(shootDays).where(eq(shootDays.id, id));
    },
    replaceShots(id, shotIds) {
      return db.transaction(async (tx) => {
        // Locking the day makes simultaneous changes of its order wait for each other.
        const [day] = await tx
          .select({ projectId: shootDays.projectId })
          .from(shootDays)
          .where(eq(shootDays.id, id))
          .for('update');
        if (!day) return 'day-missing';

        if (shotIds.length > 0) {
          // The lock keeps the shots from being deleted before they are scheduled.
          const valid = await tx
            .select({ id: shots.id })
            .from(shots)
            .innerJoin(scenes, eq(scenes.id, shots.sceneId))
            .where(and(inArray(shots.id, shotIds), eq(scenes.projectId, day.projectId)))
            .for('key share', { of: shots });
          if (valid.length !== shotIds.length) return 'shot-not-in-project';
        }

        await tx.delete(dayShots).where(eq(dayShots.shootDayId, id));
        if (shotIds.length > 0) {
          await tx
            .insert(dayShots)
            .values(shotIds.map((shotId, position) => ({ shootDayId: id, shotId, position })));
        }
        return 'replaced';
      });
    },
  };
}

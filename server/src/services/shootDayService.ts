/**
 * Shoot day operations.
 *
 * @packageDocumentation
 */
import {
  computeTimeline,
  START_BEFORE_CALL_MESSAGE,
  startsAfterCall,
  type CreateShootDayInput,
  type ShootDay,
  type ShootDaySummary,
  type ShootDayWithShots,
  type UpdateShootDayInput,
} from '@slate/shared';
import { isUniqueViolation } from '../db/errors.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';
import type {
  ReplaceResult,
  ShootDayRepository,
  ShootDayRow,
} from '../repositories/shootDayRepository.js';
import type { Ownership } from './ownership.js';
import { toShot } from './shotService.js';

/** Shoot day operations on behalf of a user. Data of other users is reported as not found. */
export interface ShootDayService {
  /** Lists a project's days in calendar order. */
  list: (userId: string, projectId: string) => Promise<ShootDaySummary[]>;
  /** Adds a day. */
  create: (userId: string, projectId: string, input: CreateShootDayInput) => Promise<ShootDay>;
  /** Returns a day with its shots in shooting order. */
  get: (userId: string, dayId: string) => Promise<ShootDayWithShots>;
  /** Changes the given fields; throws {@link ValidationError} if the times no longer fit. */
  update: (userId: string, dayId: string, changes: UpdateShootDayInput) => Promise<ShootDay>;
  /** Deletes the day. Its shots become unscheduled. */
  remove: (userId: string, dayId: string) => Promise<void>;
  /**
   * Replaces the complete order of a day. Throws {@link ValidationError} if a shot is not part of
   * the project and {@link ConflictError} if one is scheduled on another day; the previous order
   * then stays as it was.
   */
  setShots: (userId: string, dayId: string, shotIds: string[]) => Promise<ShootDayWithShots>;
}

/**
 * Creates the shoot day service.
 *
 * @param days - Shoot day repository.
 * @param owned - Ownership checks.
 * @returns The service.
 */
export function createShootDayService(days: ShootDayRepository, owned: Ownership): ShootDayService {
  /**
   * Adds the ordered shots and their times to a day.
   *
   * @param day - The stored day.
   * @returns The day as the API returns it.
   */
  const withShots = async (day: ShootDayRow): Promise<ShootDayWithShots> => {
    const shootDay = toShootDay(day);
    const rows = await days.listShots(day.id);
    const shots = rows.map(({ shot, scene }) => ({ ...toShot(shot), scene }));
    return { ...shootDay, shots, timeline: computeTimeline(shootDay, shots) };
  };

  return {
    async list(userId, projectId) {
      await owned.project(userId, projectId);
      const rows = await days.listByProject(projectId);
      return rows.map((row) => ({ ...toShootDay(row), shotCount: row.shotCount }));
    },
    async create(userId, projectId, { place, ...fields }) {
      await owned.project(userId, projectId);
      return toShootDay(await days.insert({ ...fields, ...toColumns(place), projectId }));
    },
    async get(userId, dayId) {
      return withShots(await owned.day(userId, dayId));
    },
    async update(userId, dayId, { place, ...fields }) {
      const current = toShootDay(await owned.day(userId, dayId));
      if (!startsAfterCall({ ...current, ...fields })) {
        throw new ValidationError([{ path: 'shootingStarts', message: START_BEFORE_CALL_MESSAGE }]);
      }
      const row = await days.update(dayId, { ...fields, ...(place && toColumns(place)) });
      if (!row) throw new NotFoundError('Shoot day not found.');
      return toShootDay(row);
    },
    async remove(userId, dayId) {
      await owned.day(userId, dayId);
      await days.remove(dayId);
    },
    async setShots(userId, dayId, shotIds) {
      const day = await owned.day(userId, dayId);
      let result: ReplaceResult;
      try {
        result = await days.replaceShots(dayId, shotIds);
      } catch (error: unknown) {
        if (isUniqueViolation(error, 'day_shots_shot_unique')) {
          throw new ConflictError('One of the shots is already scheduled on another day.');
        }
        throw error;
      }
      if (result === 'day-missing') throw new NotFoundError('Shoot day not found.');
      if (result === 'shot-not-in-project') {
        throw new ValidationError([
          { path: 'shotIds', message: 'One of the shots is not part of this project.' },
        ]);
      }
      return withShots(day);
    },
  };
}

/**
 * Converts a weather point to its columns.
 *
 * @param place - The weather point.
 * @returns The column values.
 */
function toColumns(place: CreateShootDayInput['place']) {
  const { name, latitude, longitude, timezone } = place;
  return { placeName: name, latitude, longitude, timezone };
}

/**
 * Converts a stored day to its API form. PostgreSQL returns times with seconds, which a call sheet
 * never needs. The share token is left out on purpose.
 *
 * @param row - The stored day.
 * @returns The day as the API returns it.
 */
function toShootDay(row: ShootDayRow): ShootDay {
  return {
    id: row.id,
    projectId: row.projectId,
    date: row.date,
    callTime: row.callTime.slice(0, 5),
    shootingStarts: row.shootingStarts.slice(0, 5),
    plannedWrap: row.plannedWrap?.slice(0, 5) ?? null,
    locationLabel: row.locationLabel,
    place: {
      name: row.placeName,
      latitude: row.latitude,
      longitude: row.longitude,
      timezone: row.timezone,
    },
  };
}

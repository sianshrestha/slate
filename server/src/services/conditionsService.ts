/**
 * The conditions check of a shoot day.
 *
 * @packageDocumentation
 */
import type { DayConditions } from '@slate/shared';
import { dayConditions } from '../domain/conditions.js';
import type { ForecastService } from './forecastService.js';
import type { ShootDayService } from './shootDayService.js';

/** Conditions operations on behalf of a user. */
export interface ConditionsService {
  /** Checks a day against light and weather. Days of other users are reported as not found. */
  get: (userId: string, dayId: string) => Promise<DayConditions>;
}

/**
 * Creates the conditions service.
 *
 * @param days - Shoot days; also checks the ownership.
 * @param forecasts - Forecasts.
 * @returns The service.
 */
export function createConditionsService(
  days: Pick<ShootDayService, 'get'>,
  forecasts: ForecastService,
): ConditionsService {
  return {
    async get(userId, dayId) {
      const day = await days.get(userId, dayId);
      return dayConditions(day, await forecasts.get(day.date, day.place));
    },
  };
}

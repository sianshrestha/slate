/**
 * Changes to the order of a shoot day, and the shots that can still be added to it.
 *
 * @packageDocumentation
 */
import type { SceneWithShots, ScheduledShot } from '@slate/shared';

/**
 * Puts a shot at a position. A shot that is already in the list moves, a new one is added.
 *
 * @param shots - The shots in shooting order.
 * @param shot - The shot to place.
 * @param index - Its position in the result.
 * @returns The new order.
 */
export function placeAt(shots: ScheduledShot[], shot: ScheduledShot, index: number) {
  return shots.filter(({ id }) => id !== shot.id).toSpliced(index, 0, shot);
}

/** A scene with those of its shots that can be added to the day. */
export interface OpenScene {
  /** The scene. */
  scene: SceneWithShots;
  /** Its shots without a day. */
  shots: ScheduledShot[];
}

/**
 * Finds the shots that can be added to a day: those on no day, and those that were on this day and
 * have just been taken off.
 *
 * @param scenes - All scenes of the project.
 * @param dayId - ID of the day.
 * @param scheduled - The shots on the day at the moment.
 * @returns The scenes that have such shots.
 */
export function openScenes(
  scenes: SceneWithShots[],
  dayId: string,
  scheduled: ScheduledShot[],
): OpenScene[] {
  const used = new Set(scheduled.map(({ id }) => id));
  return scenes
    .map((scene) => ({
      scene,
      shots: scene.shots
        .filter(({ id, scheduledOn }) => !used.has(id) && (scheduledOn?.dayId ?? dayId) === dayId)
        .map((shot) => ({ ...shot, scene })),
    }))
    .filter(({ shots }) => shots.length > 0);
}

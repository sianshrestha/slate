/**
 * Words for the fixed lists of the planning domain, and suggestions for the next number or code.
 *
 * @packageDocumentation
 */
import type { CameraMovement, ShotSize, ShotStatus, TimeOfDay } from '@slate/shared';

/** What the abbreviations of the shot sizes stand for. */
export const SIZE_NAMES: Record<ShotSize, string> = {
  EWS: 'Extreme wide shot',
  WS: 'Wide shot',
  MS: 'Medium shot',
  MCU: 'Medium close-up',
  CU: 'Close-up',
  ECU: 'Extreme close-up',
  INSERT: 'Insert',
};

/** Names of the camera movements. */
export const MOVEMENT_NAMES: Record<CameraMovement, string> = {
  STATIC: 'Static',
  PAN: 'Pan',
  TILT: 'Tilt',
  DOLLY: 'Dolly',
  HANDHELD: 'Handheld',
  GIMBAL: 'Gimbal',
  DRONE: 'Drone',
};

/** Names of the shot statuses. */
export const STATUS_NAMES: Record<ShotStatus, string> = {
  PLANNED: 'Planned',
  DONE: 'Done',
  CUT: 'Cut',
};

/** Names of the times of day. */
export const TIME_NAMES: Record<TimeOfDay, string> = {
  DAY: 'Day',
  NIGHT: 'Night',
  DAWN: 'Dawn',
  DUSK: 'Dusk',
};

/**
 * Suggests the number of a new scene.
 *
 * @param numbers - The numbers in use.
 * @returns The whole number after the highest one.
 */
export function nextSceneNumber(numbers: string[]): string {
  return String(Math.max(0, ...numbers.map((number) => Number.parseInt(number, 10) || 0)) + 1);
}

// Without I and O, which look like 1 and 0 on a slate.
const LETTERS = [...'ABCDEFGHJKLMNPQRSTUVWXYZ'];

/**
 * Suggests the code of a new shot: `4A`, `4B`, … in scene 4.
 *
 * @param sceneNumber - Number of the scene.
 * @param codes - The codes in use in the scene.
 * @returns The code after the last one, or an empty text if the scene has no plain number or the
 * alphabet is used up.
 */
export function nextShotCode(sceneNumber: string, codes: string[]): string {
  if (!/^\d+$/.test(sceneNumber)) return '';
  const last = LETTERS.findLastIndex((letter) => codes.includes(sceneNumber + letter));
  const letter = LETTERS[last + 1];
  return letter === undefined ? '' : sceneNumber + letter;
}

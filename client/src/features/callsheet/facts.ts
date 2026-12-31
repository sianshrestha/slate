/**
 * Facts of a call sheet that have to be put together first.
 *
 * @packageDocumentation
 */
import type { DayConditions, HourlyForecast, ShootDaySummary } from '@slate/shared';
import { countOf } from '../../lib/format';

/**
 * Says which of the project's shoot days this is.
 *
 * @param days - All shoot days, in ascending order.
 * @param dayId - ID of the day.
 * @returns For example "Day 1 of 3", or `null` if the day is not among them.
 */
export function dayNumber(days: ShootDaySummary[], dayId: string): string | null {
  const index = days.findIndex(({ id }) => id === dayId);
  return index === -1 ? null : `Day ${index + 1} of ${days.length}`;
}

/**
 * Sums up the forecast for the hours of the shoot, always with the worst value.
 *
 * @param hours - The hours of the shoot.
 * @returns For example "3–4 °C · rain up to 33% · gusts up to 42 km/h", or `null` without a forecast.
 */
export function weatherSummary(hours: HourlyForecast[]): string | null {
  if (hours.length === 0) return null;
  const temperatures = hours.map(({ temperatureC }) => Math.round(temperatureC));
  const low = Math.min(...temperatures);
  const high = Math.max(...temperatures);
  // "to", because a dash is hard to read next to a minus sign.
  const range = low === high ? String(low) : low < 0 ? `${low} to ${high}` : `${low}–${high}`;
  const rain = hours.flatMap(({ rainProbability }) => rainProbability ?? []);
  const gusts = Math.round(Math.max(...hours.map(({ gustsKmh }) => gustsKmh)));
  return [
    `${range}\u00a0°C`,
    rain.length > 0 ? `rain up to ${Math.max(...rain)}%` : 'chance of rain not known yet',
    `gusts up to ${gusts}\u00a0km/h`,
  ].join(' · ');
}

/**
 * Names the times of the light in the order of the day.
 *
 * @param sun - Sun times of the day.
 * @returns Name and time of each; a dash for what does not happen that day.
 */
export function sunTimes(sun: DayConditions['sun']): [name: string, time: string][] {
  const period = (from: { time: string } | null, to: { time: string } | null) =>
    from && to ? `${from.time}–${to.time}` : '–';
  return [
    ['Sunrise', sun.sunrise?.time ?? '–'],
    ['Golden, morning', period(sun.sunrise, sun.goldenMorningEnd)],
    ['Golden, evening', period(sun.goldenEveningStart, sun.sunset)],
    ['Sunset', sun.sunset?.time ?? '–'],
    ['Dusk ends', sun.civilDusk?.time ?? '–'],
  ];
}

/**
 * Adds up the shots of a day.
 *
 * @param count - Number of shots.
 * @param minutes - Their minutes together.
 * @returns For example "5 shots · 4 h 15 min".
 */
export function workload(count: number, minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const duration = [
    hours > 0 && `${hours}\u00a0h`,
    (rest > 0 || hours === 0) && `${rest}\u00a0min`,
  ];
  return `${countOf(count, 'shot')} · ${duration.filter(Boolean).join(' ')}`;
}

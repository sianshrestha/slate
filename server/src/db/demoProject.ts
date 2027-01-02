/**
 * The demo project: a fictional short film whose shoot day shows what Slate checks (ADR-0025).
 *
 * @packageDocumentation
 */
import { addDays, localDate, localTime, toInstant } from '@slate/shared';
import { sunEvents } from '../domain/sun.js';
import type { scenes, shootDays, shots } from './schema.js';

const MINUTE_MS = 60 * 1000;
const SATURDAY = 6;

/** Time between the call and the first shot. */
const SETUP_MINUTES = 60;
/** Time between the estimated and the planned wrap. */
const RESERVE_MINUTES = 15;
/** How long before sunset scene 4 starts: its last shot, 60 minutes later, ends in the dark. */
const BEFORE_SUNSET_MINUTES = 66;
/** In a day that is under way: how late each finished shot was. The last value is the delay. */
const DELAYS = [0, 3, 5, 5, 9, 12];
/** In a day that is under way: when the last shot was finished. */
const LAST_DONE_MINUTES_AGO = 5;

/** A shot of the demo project. */
export type DemoShot = Pick<
  typeof shots.$inferInsert,
  'code' | 'size' | 'lensMm' | 'movement' | 'estMinutes' | 'notes'
>;
/** A scene of the demo project with its shots. */
export type DemoScene = Omit<typeof scenes.$inferInsert, 'id' | 'projectId'> & {
  /** The shots in shooting order. */
  shots: DemoShot[];
};
/** When and where the demo project is shot. */
export type DemoDay = Omit<typeof shootDays.$inferInsert, 'id' | 'projectId' | 'shareToken'>;

/** Title and logline of the demo project. The title also identifies it when it is seeded again. */
export const DEMO_PROJECT = {
  title: 'Last Train to Deutz',
  logline:
    'Mira misses the last train home and spends the night with the stranger who missed it too.',
};

/**
 * The scenes in shooting order, which is not the order of the story: scene 4 needs the evening
 * light, scene 3 is an interior and can wait until after dark.
 */
export const DEMO_SCENES: readonly DemoScene[] = [
  {
    number: '1',
    setting: 'INT',
    timeOfDay: 'DAY',
    locationName: 'Mira’s kitchen',
    synopsis: 'Mira finds the ticket and realises that the train leaves tonight.',
    shots: [
      shot('1A', 'WS', 24, 'STATIC', 15, 'Mira comes in, bag still on her shoulder.'),
      shot('1B', 'MCU', 50, 'HANDHELD', 20, 'She reads the ticket twice.'),
      shot('1C', 'INSERT', 85, 'STATIC', 15, 'The ticket: last train, 23:48.'),
    ],
  },
  {
    number: '2',
    setting: 'INT',
    timeOfDay: 'DAY',
    locationName: 'Ticket hall, Köln Messe/Deutz',
    synopsis: 'Mira asks for another connection. There is none.',
    shots: [
      shot('2A', 'EWS', 18, 'DOLLY', 25, 'Mira crosses the empty hall.'),
      shot('2B', 'MS', 35, 'STATIC', 15, 'At the counter, over the shoulder.'),
      shot('2C', 'CU', 85, 'STATIC', 20, 'Her face as the shutter goes down.'),
    ],
  },
  {
    number: '4',
    setting: 'EXT',
    timeOfDay: 'DAY',
    locationName: 'Rheinboulevard',
    synopsis: 'The next day. Mira and Jonas on the steps by the river.',
    shots: [
      shot('4A', 'WS', 24, 'GIMBAL', 30, 'The bridge, then down to the steps.'),
      shot('4B', 'MS', 35, 'STATIC', 30, 'Two-shot on the steps, cathedral behind them.'),
      shot('4C', 'CU', 85, 'HANDHELD', 30, 'Mira laughs for the first time. Needs daylight.'),
    ],
  },
  {
    number: '3',
    setting: 'INT',
    timeOfDay: 'NIGHT',
    locationName: 'Waiting room',
    synopsis: 'Mira and Jonas share the only bench. The lights go out.',
    shots: [
      shot('3A', 'WS', 28, 'STATIC', 20, 'Both ends of the bench.'),
      shot('3B', 'MCU', 50, 'PAN', 20, 'From Jonas to Mira when the lights go out.'),
    ],
  },
];

/** Where the day takes place. */
const LOCATION = {
  locationLabel: 'Rheinboulevard, Köln-Deutz. Meet at the top of the steps.',
  placeName: 'Köln-Deutz',
  latitude: 50.9375,
  longitude: 6.975,
  timezone: 'Europe/Berlin',
};

/**
 * Plans the demo day on the next Saturday at least three days ahead, so that the weather forecast
 * covers it. Scene 4 is placed relative to the sunset of that day: shot 4A is in golden hour and
 * shot 4C runs past sunset in every season.
 *
 * @param now - The current time.
 * @returns The day.
 */
export function planDemoDay(now: Date): DemoDay {
  let date = addDays(localDate(now, LOCATION.timezone), 3);
  while (new Date(`${date}T00:00:00Z`).getUTCDay() !== SATURDAY) date = addDays(date, 1);
  return demoDayOn(date);
}

/**
 * Plans the demo day on a date.
 *
 * @param date - Local date, `YYYY-MM-DD`.
 * @returns The day.
 */
export function demoDayOn(date: string): DemoDay {
  // Cologne has a sunset on every day of the year.
  const sunset = sunEvents(date, LOCATION).sunset!;
  const step = 5 * MINUTE_MS;
  const sceneFour =
    Math.floor((sunset.getTime() - BEFORE_SUNSET_MINUTES * MINUTE_MS) / step) * step;
  const before = DEMO_SCENES.slice(
    0,
    DEMO_SCENES.findIndex(({ number }) => number === '4'),
  ).flatMap((scene) => scene.shots);
  return dayFrom(new Date(sceneFour - minutesOf(before) * MINUTE_MS));
}

/**
 * Plans a demo day that is under way right now, to try out the on-set mode: the first six shots
 * are done and the crew is twelve minutes behind.
 *
 * @param now - The current time.
 * @returns The day, and when each finished shot was done, in shooting order.
 */
export function demoDayUnderWay(now: Date): { day: DemoDay; doneAt: Date[] } {
  const finished = DEMO_SCENES.flatMap((scene) => scene.shots).slice(0, DELAYS.length);
  const delay = DELAYS.at(-1)!;
  const minute = Math.floor(now.getTime() / MINUTE_MS);
  const start = minute - LAST_DONE_MINUTES_AGO - delay - minutesOf(finished);
  return {
    day: dayFrom(new Date(start * MINUTE_MS)),
    doneAt: DELAYS.map((late, index) => {
      const planned = minutesOf(finished.slice(0, index + 1));
      return new Date((start + planned + late) * MINUTE_MS);
    }),
  };
}

/**
 * Builds the day around the start of the first shot.
 *
 * @param start - Start of the first shot.
 * @returns The day.
 */
function dayFrom(start: Date): DemoDay {
  const { timezone } = LOCATION;
  const date = localDate(start, timezone);
  const at = (minutes: number) => new Date(start.getTime() + minutes * MINUTE_MS);
  const call = at(-SETUP_MINUTES);
  const midnight = toInstant(date, '00:00', timezone);
  const total = minutesOf(DEMO_SCENES.flatMap((scene) => scene.shots));
  return {
    ...LOCATION,
    date,
    // The call is on the same date as the start (ADR-0027), even shortly after midnight.
    callTime: localTime(call < midnight ? midnight : call, timezone),
    shootingStarts: localTime(start, timezone),
    plannedWrap: localTime(at(total + RESERVE_MINUTES), timezone),
  };
}

/**
 * Adds up durations.
 *
 * @param list - The shots.
 * @returns Minutes of all shots together.
 */
function minutesOf(list: readonly DemoShot[]): number {
  return list.reduce((sum, { estMinutes }) => sum + estMinutes, 0);
}

/**
 * Writes a shot in one line.
 *
 * @param code - Shot code.
 * @param size - Shot size.
 * @param lensMm - Focal length.
 * @param movement - Camera movement.
 * @param estMinutes - Duration.
 * @param notes - What happens.
 * @returns The shot.
 */
function shot(
  code: string,
  size: DemoShot['size'],
  lensMm: number,
  movement: DemoShot['movement'],
  estMinutes: number,
  notes: string,
): DemoShot {
  return { code, size, lensMm, movement, estMinutes, notes };
}

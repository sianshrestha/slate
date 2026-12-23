/**
 * Contract of the conditions check: light, weather and warnings of a shoot day.
 *
 * @packageDocumentation
 */
import { z } from 'zod';

/** An instant together with the time clocks at the location show. */
export const momentSchema = z.object({
  at: z.iso.datetime(),
  /** Local time, `HH:MM`. */
  time: z.string(),
});

/** Light by the height of the sun: above 6°, up to 6°, down to -6° (civil twilight), below. */
export const LIGHT_PHASES = ['DAY', 'GOLDEN', 'BLUE', 'NIGHT'] as const;

/** A period with the same light. */
export const lightBandSchema = z.object({
  phase: z.enum(LIGHT_PHASES),
  start: momentSchema,
  end: momentSchema,
});

/** Sun times of the shoot date; an event is `null` where it does not happen, as in polar summer. */
export const sunTimesSchema = z.object({
  civilDawn: momentSchema.nullable(),
  sunrise: momentSchema.nullable(),
  /** End of the morning golden hour, which starts at sunrise. */
  goldenMorningEnd: momentSchema.nullable(),
  /** Start of the evening golden hour, which ends at sunset. */
  goldenEveningStart: momentSchema.nullable(),
  sunset: momentSchema.nullable(),
  civilDusk: momentSchema.nullable(),
});

/** Forecast of one hour. Every value describes the hour that begins at `start`. */
export const hourlyForecastSchema = z.object({
  start: z.iso.datetime(),
  temperatureC: z.number(),
  /** Chance of rain in percent; `null` where the forecast does not reach far enough. */
  rainProbability: z.number().nullable(),
  precipitationMm: z.number(),
  /** Cloud cover in percent. */
  cloudCover: z.number(),
  windKmh: z.number(),
  /** Strongest gust of the hour. */
  gustsKmh: z.number(),
});

/**
 * How far the forecast can be trusted: `fresh` is at most an hour old, `stale` is an older one
 * because the service did not answer, and the other two come without data.
 */
export const FORECAST_STATUSES = ['fresh', 'stale', 'unavailable', 'not_yet_available'] as const;

/** Rules of the conditions check, see {@link warningSchema}. */
export const CONDITION_RULES = [
  'DAYLIGHT',
  'NOT_DARK',
  'TWILIGHT',
  'RAIN',
  'WIND',
  'GOLDEN_HOUR',
  'OVERRUN',
  'FORECAST',
] as const;

/** `positive` marks good news, such as a shot in golden hour. */
export const WARNING_SEVERITIES = ['error', 'warning', 'info', 'positive'] as const;

/** A finding of the conditions check. */
export const warningSchema = z.object({
  rule: z.enum(CONDITION_RULES),
  severity: z.enum(WARNING_SEVERITIES),
  /** Shots it is about, in shooting order; empty if it concerns the whole day. */
  shotIds: z.array(z.uuid()),
  /** Text for the user. */
  message: z.string(),
});

/** Light, weather and warnings of a shoot day. */
export const dayConditionsSchema = z.object({
  sun: sunTimesSchema,
  /** The light from midnight to midnight, or to the wrap if that is later. */
  light: z.array(lightBandSchema),
  forecast: z.object({
    status: z.enum(FORECAST_STATUSES),
    /** When the forecast was loaded; `null` without data. */
    fetchedAt: z.iso.datetime().nullable(),
    /** First date on which a forecast can be loaded; only for `not_yet_available`. */
    availableFrom: z.iso.date().nullable(),
    /** The hours of the same period as `light`. */
    hours: z.array(
      hourlyForecastSchema.extend({
        /** Local time at which the hour begins, `HH:MM`. */
        startTime: z.string(),
      }),
    ),
  }),
  warnings: z.array(warningSchema),
});

/** An instant with its local time. */
export type Moment = z.infer<typeof momentSchema>;
/** One of {@link LIGHT_PHASES}. */
export type LightPhase = (typeof LIGHT_PHASES)[number];
/** Sun times of a date. */
export type SunTimes = z.infer<typeof sunTimesSchema>;
/** Forecast of one hour. */
export type HourlyForecast = z.infer<typeof hourlyForecastSchema>;
/** One of {@link FORECAST_STATUSES}. */
export type ForecastStatus = (typeof FORECAST_STATUSES)[number];
/** A finding of the conditions check. */
export type Warning = z.infer<typeof warningSchema>;
/** Light, weather and warnings of a shoot day. */
export type DayConditions = z.infer<typeof dayConditionsSchema>;

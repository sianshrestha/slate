/**
 * The light of the day as a strip, with the shots on the same time axis.
 *
 * @packageDocumentation
 */
import type { DayConditions, LightPhase, ScheduledShot, TimelineEntry } from '@slate/shared';
import { Sunrise, Sunset } from 'lucide-react';
import { cn } from '../../lib/cn';
import { placeOn, shownPeriod } from './band';

/** Name and colour of each kind of light. */
export const LIGHT: Record<LightPhase, { name: string; className: string }> = {
  DAY: { name: 'Daylight', className: 'bg-sun-day' },
  GOLDEN: { name: 'Golden hour', className: 'bg-sun-golden' },
  BLUE: { name: 'Blue hour', className: 'bg-sun-blue' },
  NIGHT: { name: 'Night', className: 'bg-sun-night' },
};

/** Properties of {@link SunBand}. */
export interface SunBandProps {
  /** Light and warnings of the day. */
  conditions: DayConditions;
  /** The shots, in the order of the times. */
  shots: ScheduledShot[];
  /** Times of the shots; during a drag, those after a drop. */
  entries: TimelineEntry[];
}

/**
 * Shows where in the light each shot falls. Hidden from screen readers, because the schedule and
 * the list of the light contain the same times as text.
 *
 * @param props - Light, shots and times.
 * @returns The strip with sunrise and sunset below it.
 */
export function SunBand(props: SunBandProps) {
  const { conditions, shots, entries } = props;
  const shown = shownPeriod(conditions, entries);
  const dark = new Set(
    conditions.warnings
      .filter(({ severity }) => severity === 'error')
      .flatMap(({ shotIds }) => shotIds),
  );
  const codes = new Map(shots.map(({ id, code }) => [id, code]));
  const { sunrise, sunset } = conditions.sun;
  return (
    <div aria-hidden="true" className="mb-6">
      <div className="relative h-6 overflow-hidden rounded-sm md:h-7">
        {conditions.light.map(({ phase, start, end }) => {
          const place = placeOn(shown, start.at, end.at);
          return (
            place && (
              <div
                key={start.at}
                title={`${LIGHT[phase].name} ${start.time}–${end.time}`}
                className={cn('absolute inset-y-0', LIGHT[phase].className)}
                style={{ left: `${place.left}%`, width: `${place.width}%` }}
              />
            )
          );
        })}
        {entries.map(({ shotId, start, end, startTime, endTime }) => {
          const place = placeOn(shown, start, end);
          return (
            place && (
              <div
                key={shotId}
                data-shot={codes.get(shotId)}
                title={`${codes.get(shotId)} ${startTime}–${endTime}`}
                className={cn(
                  'absolute inset-y-1 rounded-sm border-[1.5px] bg-surface',
                  dark.has(shotId) ? 'border-danger' : 'border-text',
                )}
                style={{ left: `${place.left}%`, width: `${place.width}%` }}
              />
            )
          );
        })}
      </div>
      <div className="relative mt-1 h-5 font-mono text-data text-text-secondary">
        {[
          { event: sunrise, Icon: Sunrise },
          { event: sunset, Icon: Sunset },
        ].map(({ event, Icon }, index) => {
          const place = event && placeOn(shown, event.at, new Date(shown.end).toISOString());
          return (
            place && (
              <span
                key={index}
                className={cn(
                  'absolute flex items-center gap-1',
                  // Sunset ends at its mark, so that the two never meet on a short day.
                  index === 1 && '-translate-x-full',
                )}
                style={{ left: `${place.left}%` }}
              >
                <Icon strokeWidth={1.75} className="size-4" />
                {event.time}
              </span>
            )
          );
        })}
      </div>
    </div>
  );
}

/**
 * Light, weather and warnings of a shoot day.
 *
 * @packageDocumentation
 */
import type { DayConditions, TimelineEntry } from '@slate/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { StatusChip } from '../../components/StatusChip';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/cn';
import { countOf } from '../../lib/format';
import { placeOn, shownPeriod } from './band';
import { bySeverity, isProblem, nameOf, SEVERITY_VARIANTS } from './findings';
import { LIGHT } from './SunBand';

const HOUR_MS = 60 * 60 * 1000;

/** Properties of {@link ConditionsPanel}. */
export interface ConditionsPanelProps {
  /** State and result of the check. */
  query: UseQueryResult<DayConditions>;
  /** Times of the shots. */
  entries: TimelineEntry[];
  /** Whether the plan has changed since the check. */
  outdated: boolean;
}

/**
 * The findings first, then the light and the forecast they are based on. On tablets everything but
 * the most serious finding is folded, because the panel lies above the two lists there.
 *
 * @param props - Result of the check and times of the shots.
 * @returns The content of the panel.
 */
export function ConditionsPanel(props: ConditionsPanelProps) {
  const { query, entries, outdated } = props;
  const [unfolded, setUnfolded] = useState(false);
  const id = useId();

  if (query.isPending) return <LoadingState label="Checking light and weather" />;
  // Older data is not shown in this case: it would look like a check of the current plan.
  if (query.isError) {
    return (
      <ErrorState
        title="Light and weather could not be checked"
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const conditions = query.data;
  const problems = conditions.warnings.filter(isProblem).length;
  const hasNotice = conditions.warnings.some(({ severity }) => severity === 'info');
  let summary = 'All clear';
  if (outdated) summary = 'Checking …';
  else if (problems > 0) summary = `${countOf(problems, 'problem')} found`;
  else if (entries.length === 0) summary = 'Add shots to check them.';
  else if (hasNotice) summary = 'No problems found so far';

  return (
    <div className="grid gap-4">
      <p role="status" className="text-text-secondary">
        {summary}
      </p>
      <ul
        id={id}
        className={cn('grid gap-3 transition-opacity empty:hidden', outdated && 'opacity-50')}
      >
        {bySeverity(conditions.warnings).map((finding, index) => (
          <li
            key={finding.rule + finding.message}
            className={cn(
              'grid justify-items-start gap-1',
              index > 0 && !unfolded && 'md:max-lg:hidden',
            )}
          >
            <StatusChip variant={SEVERITY_VARIANTS[finding.severity]}>
              {nameOf(finding, conditions)}
            </StatusChip>
            <span className="text-body-sm">{finding.message}</span>
          </li>
        ))}
      </ul>
      <Button
        variant="ghost"
        aria-expanded={unfolded}
        aria-controls={`${id} ${id}-details`}
        className="hidden justify-self-start md:max-lg:inline-flex"
        onClick={() => {
          setUnfolded(!unfolded);
        }}
      >
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.75}
          className={cn('size-4', unfolded && 'rotate-180')}
        />
        {unfolded ? 'Show less' : 'Show all conditions'}
      </Button>
      <div id={`${id}-details`} className={cn('grid gap-4', !unfolded && 'md:max-lg:hidden')}>
        <Light conditions={conditions} />
        <Forecast conditions={conditions} entries={entries} />
      </div>
    </div>
  );
}

/** Properties of {@link Light}. */
interface LightProps {
  /** The conditions. */
  conditions: DayConditions;
}

/**
 * The kinds of light with their times; also the key to the colours of the sun band.
 *
 * @param props - The conditions.
 * @returns The list.
 */
function Light(props: LightProps) {
  return (
    <section>
      <h3 className="mb-2 text-h3">Light</h3>
      <ul className="grid gap-1 text-body-sm">
        {props.conditions.light.map(({ phase, start, end }) => (
          <li key={start.at} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cn('size-3 rounded-sm border', LIGHT[phase].className)}
            />
            <span className="flex-1">{LIGHT[phase].name}</span>
            <span className="font-mono text-data tabular-nums">
              {start.time}–{end.time}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Properties of {@link Forecast}. */
interface ForecastProps {
  /** The conditions. */
  conditions: DayConditions;
  /** Times of the shots. */
  entries: TimelineEntry[];
}

/**
 * The forecast for the hours of the shoot, or from dawn to dusk while nothing is planned.
 *
 * @param props - Conditions and times of the shots.
 * @returns The table, or nothing without a forecast; the findings then say why.
 */
function Forecast(props: ForecastProps) {
  const { conditions, entries } = props;
  const first = entries[0];
  const last = entries.at(-1);
  const period =
    first && last
      ? { start: Date.parse(first.start), end: Date.parse(last.end) }
      : shownPeriod(conditions, entries);
  const hours = conditions.forecast.hours.filter(({ start }) =>
    placeOn(period, start, new Date(Date.parse(start) + HOUR_MS).toISOString()),
  );
  if (hours.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 text-h3">Forecast</h3>
      <table className="w-full text-right text-body-sm">
        <thead className="text-text-secondary">
          <tr>
            <th scope="col" className="py-1 text-left font-medium">
              Hour
            </th>
            <th scope="col" className="py-1 font-medium">
              °C
            </th>
            <th scope="col" className="py-1 font-medium">
              Rain
            </th>
            <th scope="col" className="py-1 font-medium">
              Gusts km/h
            </th>
          </tr>
        </thead>
        <tbody className="font-mono text-data tabular-nums">
          {hours.map(({ start, startTime, temperatureC, rainProbability, gustsKmh }) => (
            <tr key={start} className="border-t">
              <th scope="row" className="py-1 text-left font-normal">
                {startTime}
              </th>
              <td>{Math.round(temperatureC)}</td>
              <td>{rainProbability === null ? '–' : `${rainProbability}%`}</td>
              <td>{Math.round(gustsKmh)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-body-sm text-text-secondary">
        Weather data by{' '}
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noreferrer"
          className="rounded-sm text-accent-ink underline"
        >
          Open-Meteo.com
        </a>
      </p>
    </section>
  );
}

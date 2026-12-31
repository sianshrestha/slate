/**
 * Light, weather and warnings on a call sheet.
 *
 * @packageDocumentation
 */
import type { DayConditions, ShootDayWithShots } from '@slate/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { StatusChip } from '../../components/StatusChip';
import { Button } from '../../components/ui/button';
import { formatMoment } from '../../lib/format';
import { shootHours } from '../conditions/band';
import { bySeverity, nameOf, SEVERITY_VARIANTS } from '../conditions/findings';
import { sunTimes, weatherSummary } from './facts';

/** Properties of {@link LightAndWeather}. */
export interface LightAndWeatherProps {
  /** The day. */
  day: ShootDayWithShots;
  /** State and result of the check. */
  query: UseQueryResult<DayConditions>;
}

/**
 * The times of the sun, one line of weather and all findings. Without a result the sheet says so,
 * because on paper nobody can see that something is missing.
 *
 * @param props - The day and its check.
 * @returns The section.
 */
export function LightAndWeather(props: LightAndWeatherProps) {
  const { day, query } = props;
  return (
    <section>
      <h2 className="mb-2 text-h3 wrap-anywhere">Light and weather · {day.place.name}</h2>
      {query.isPending ? (
        <p role="status">Not checked yet …</p>
      ) : query.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StatusChip variant="danger">Not checked</StatusChip>
          <p>Light and weather could not be checked. {query.error.message}</p>
          <Button className="print:hidden" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <Result day={day} conditions={query.data} />
      )}
    </section>
  );
}

/** Properties of {@link Result}. */
interface ResultProps {
  /** The day. */
  day: ShootDayWithShots;
  /** Result of the check. */
  conditions: DayConditions;
}

/**
 * The result of the check.
 *
 * @param props - The day and the result.
 * @returns Sun times, weather and findings.
 */
function Result(props: ResultProps) {
  const { day, conditions } = props;
  const { fetchedAt } = conditions.forecast;
  const weather = weatherSummary(shootHours(conditions, day.timeline.entries));
  return (
    <>
      <dl className="flex flex-wrap gap-x-6 gap-y-2">
        {sunTimes(conditions.sun).map(([name, time]) => (
          <div key={name}>
            <dt className="text-label text-text-secondary">{name}</dt>
            <dd className="font-mono text-data tabular-nums">{time}</dd>
          </div>
        ))}
      </dl>
      {weather !== null && (
        <p className="mt-2">
          {weather}
          {fetchedAt !== null && (
            <span className="text-text-secondary">
              {' '}
              (Open-Meteo.com, {formatMoment(new Date(fetchedAt))})
            </span>
          )}
        </p>
      )}
      {conditions.warnings.length > 0 && (
        <ul aria-label="Warnings" className="mt-3 grid gap-1.5">
          {bySeverity(conditions.warnings).map((finding) => (
            <li
              key={finding.rule + finding.message}
              className="flex break-inside-avoid flex-wrap items-center gap-x-2 gap-y-1"
            >
              <StatusChip variant={SEVERITY_VARIANTS[finding.severity]}>
                {nameOf(finding, conditions)}
              </StatusChip>
              {finding.message}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

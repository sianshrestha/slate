/**
 * The call sheet of a shoot day, on the screen and on paper.
 *
 * @packageDocumentation
 */
import type { ShootDayWithShots } from '@slate/shared';
import { useIsMutating } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useParams } from 'react-router';
import { NotFoundPage } from '../../app/ErrorPages';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { RequestError } from '../../lib/api';
import { formatDay, formatMoment } from '../../lib/format';
import { useConditions } from '../conditions/useConditions';
import { dayKey, useDay, useDays } from '../days/useDays';
import { useProject } from '../projects/useProjects';
import { dayNumber, workload } from './facts';
import { LightAndWeather } from './LightAndWeather';
import { ShotList } from './ShotList';

/**
 * Loads the day of the address and shows its call sheet.
 *
 * @returns The page.
 */
export function CallSheetPage() {
  const { dayId = '' } = useParams();
  const day = useDay(dayId);
  if (day.isPending) return <LoadingState label="Loading call sheet" />;
  if (day.isError) {
    const { error } = day;
    if (error instanceof RequestError && error.code === 'NOT_FOUND') return <NotFoundPage />;
    return (
      <ErrorState
        title="The call sheet could not be loaded"
        message={error.message}
        onRetry={() => void day.refetch()}
      />
    );
  }
  return <CallSheet day={day.data} isLoading={day.isFetching} />;
}

/** Properties of {@link CallSheet}. */
interface CallSheetProps {
  /** The day. */
  day: ShootDayWithShots;
  /** Whether a newer version of the day is on its way. */
  isLoading: boolean;
}

/**
 * The sheet of paper. It can be printed once everything on it is up to date: a printed sheet cannot
 * correct itself.
 *
 * @param props - The day.
 * @returns The sheet with the button to print it.
 */
function CallSheet(props: CallSheetProps) {
  const { day } = props;
  const project = useProject(day.projectId);
  const days = useDays(day.projectId);
  const conditions = useConditions(day.id);
  // A change made in the planner may still be on its way to the server.
  const isSaving = useIsMutating({ mutationKey: dayKey(day.id) }) > 0;
  const printedAt = usePrintTime();

  const isBusy = [project, days, conditions].some((query) => query.isFetching);
  const date = formatDay(day.date);
  const number = dayNumber(days.data ?? [], day.id);
  const { shots, timeline } = day;
  return (
    <>
      {/* Also the suggested name of the PDF. */}
      <title>{`Call sheet ${date}${project.data ? ` · ${project.data.title}` : ''} · Slate`}</title>
      <div className="mx-auto mb-4 flex max-w-sheet flex-wrap items-center justify-between gap-4 print:hidden">
        <Link
          to={`/projects/${day.projectId}/days/${day.id}`}
          className="inline-flex min-h-11 items-center rounded-sm text-accent-ink underline"
        >
          Back to the planner
        </Link>
        <Button
          variant="primary"
          pending={props.isLoading || isSaving || isBusy}
          onClick={() => {
            window.print();
          }}
        >
          <Printer aria-hidden="true" strokeWidth={1.75} className="size-4" />
          Print call sheet
        </Button>
      </div>
      <article className="mx-auto flex max-w-sheet flex-col gap-6 rounded-md border bg-surface p-4 shadow-card wide:grid wide:grid-cols-[1fr_auto] md:p-10 print:max-w-none print:gap-5 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="min-w-0">
          <p className="text-text-secondary">
            Call sheet{number !== null && ` · ${number}`} · {date} {day.date.slice(0, 4)}
          </p>
          <h1 className="text-h1-compact wrap-anywhere wide:text-h1">
            {project.data?.title ?? (project.isError ? 'Project could not be loaded' : '…')}
          </h1>
          <p className="wrap-anywhere">Meeting point: {day.locationLabel}</p>
        </header>
        {/* The one time everybody needs stays in view while a phone scrolls through the shots. */}
        <p className="-mx-4 flex items-baseline gap-3 border-y bg-surface px-4 py-2 max-md:sticky max-md:top-0 wide:mx-0 wide:block wide:border-0 wide:p-0 wide:text-right print:static">
          <span className="text-text-secondary">Call</span>{' '}
          <span className="font-mono text-data-lg wide:block">{day.callTime}</span>
        </p>
        <dl className="flex flex-wrap gap-x-6 gap-y-2 wide:col-span-2 wide:border-y wide:py-3">
          {[
            ['Shooting starts', day.shootingStarts],
            ['Estimated wrap', shots.length > 0 ? timeline.wrapTime : null],
            ['Planned wrap', day.plannedWrap],
          ].map(
            ([name, time]) =>
              time !== null && (
                <div key={name}>
                  <dt className="text-label text-text-secondary">{name}</dt>
                  <dd className="font-mono text-data tabular-nums">{time}</dd>
                </div>
              ),
          )}
        </dl>
        <div className="wide:col-span-2">
          <LightAndWeather day={day} query={conditions} />
        </div>
        <section className="min-w-0 wide:col-span-2">
          <div className="mb-2 flex flex-wrap items-baseline gap-x-4">
            <h2 className="text-h3">Schedule</h2>
            {shots.length > 0 && (
              <p className="text-text-secondary">{workload(shots.length, timeline.totalMinutes)}</p>
            )}
          </div>
          {shots.length > 0 ? (
            <ShotList day={day} />
          ) : (
            <p>No shots are planned for this day yet.</p>
          )}
        </section>
        <footer className="hidden border-t pt-2 text-body-sm text-text-secondary wide:col-span-2 print:block">
          Slate · {date} · printed {formatMoment(printedAt)}
        </footer>
      </article>
    </>
  );
}

/**
 * Keeps the time of printing, which tells two versions of a sheet apart. The page may have been
 * open for hours, so the time is taken when the browser prepares the print.
 *
 * @returns The time.
 */
function usePrintTime(): Date {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const update = () => {
      // The browser copies the page right after this event.
      flushSync(() => {
        setTime(new Date());
      });
    };
    window.addEventListener('beforeprint', update);
    return () => {
      window.removeEventListener('beforeprint', update);
    };
  }, []);
  return time;
}

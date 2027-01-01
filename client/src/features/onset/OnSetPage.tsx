/**
 * On-set mode: the crew ticks shots off on a phone and sees whether the day is on time.
 *
 * @packageDocumentation
 */
import type { ShootDayWithShots } from '@slate/shared';
import { useLayoutEffect, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { NotFoundPage } from '../../app/ErrorPages';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { StatusChip } from '../../components/StatusChip';
import { RequestError } from '../../lib/api';
import { formatDay } from '../../lib/format';
import { useDay } from '../days/useDays';
import { measure } from './progress';
import { ShotRow } from './ShotRow';
import { useMarkShot } from './useMarkShot';
import { useNow } from './useNow';

/**
 * Loads the day of the address and shows it in the night theme.
 *
 * @returns The page.
 */
export function OnSetPage() {
  const { dayId = '' } = useParams();
  const day = useDay(dayId);
  useNightTheme();
  if (day.isPending) return <LoadingState label="Loading shoot day" />;
  if (day.isError) {
    const { error } = day;
    if (error instanceof RequestError && error.code === 'NOT_FOUND') return <NotFoundPage />;
    return (
      <ErrorState
        title="The shoot day could not be loaded"
        message={error.message}
        onRetry={() => void day.refetch()}
      />
    );
  }
  return <OnSet day={day.data} />;
}

/** Properties of {@link OnSet}. */
interface OnSetProps {
  /** The day. */
  day: ShootDayWithShots;
}

/**
 * Progress at the top, which stays in view, and the shots below.
 *
 * @param props - The day.
 * @returns The content of the page.
 */
function OnSet(props: OnSetProps) {
  const { day, isSaving, mark } = useMarkShot(props.day);
  const { done, cut, total, next, standing, wrapTime } = measure(day, useNow());
  const list = useRef<HTMLOListElement>(null);
  const times = new Map(day.timeline.entries.map(({ shotId, startTime }) => [shotId, startTime]));
  return (
    <div className="mx-auto max-w-sheet">
      <Link
        to={`/projects/${day.projectId}/days/${day.id}`}
        className="inline-flex min-h-11 items-center rounded-sm text-accent-ink underline"
      >
        Back to the planner
      </Link>
      <PageHeader title={`On set · ${formatDay(day.date)}`} />
      {day.shots.length === 0 ? (
        <EmptyState title="No shots planned">Add shots to this day in the planner.</EmptyState>
      ) : (
        <>
          <section
            aria-label="Progress"
            className="sticky top-0 z-10 -mx-4 mb-4 grid gap-2 border-b bg-canvas px-4 py-3 md:mx-0 md:px-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p>
                <span className="font-mono text-h2 tabular-nums">
                  {done}/{total}
                </span>{' '}
                done{cut > 0 && ` · ${cut} cut`}
              </p>
              {standing && <StatusChip variant={standing.variant}>{standing.text}</StatusChip>}
            </div>
            <div
              role="progressbar"
              aria-label="Shots done"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
              aria-valuetext={`${done} of ${total}`}
              className="h-2 overflow-hidden rounded-pill bg-border-strong"
            >
              <div
                className="h-full rounded-pill bg-accent transition-[width] duration-150 ease-out"
                style={{ width: `${total === 0 ? 0 : (done / total) * 100}%` }}
              />
            </div>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-text-secondary">
              {next ? (
                <button
                  type="button"
                  className="min-h-11 rounded-sm text-accent-ink underline"
                  onClick={() => {
                    list.current
                      ?.querySelector('[aria-current]')
                      ?.scrollIntoView({ block: 'center' });
                  }}
                >
                  Next: <span className="font-mono text-data">{next.code}</span>
                </button>
              ) : (
                <p>No shots left</p>
              )}
              {isSaving && <p>Saving…</p>}
              {wrapTime !== null && (
                <p>
                  Wrap ≈ <span className="font-mono text-data text-text">{wrapTime}</span>
                </p>
              )}
            </div>
          </section>
          <ol ref={list} aria-label="Shots in shooting order" className="grid gap-2">
            {day.shots.map((shot) => (
              <ShotRow
                key={shot.id}
                shot={shot}
                startTime={times.get(shot.id)}
                isNext={shot.id === next?.id}
                onMark={(status) => {
                  mark(shot.id, status);
                }}
              />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/**
 * Switches the whole page, including the header of the app, to the night theme while on-set mode is
 * open. A bright screen disturbs a night shoot.
 */
function useNightTheme(): void {
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    const before = dataset.theme;
    dataset.theme = 'night';
    return () => {
      if (before === undefined) delete dataset.theme;
      else dataset.theme = before;
    };
  }, []);
}

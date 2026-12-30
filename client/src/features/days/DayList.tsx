/**
 * Shoot days of a project.
 *
 * @packageDocumentation
 */
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { countOf, formatDay } from '../../lib/format';
import { DayCheck } from '../conditions/DayCheck';
import { DayDialog } from './DayDialog';
import { useCreateDay, useDays } from './useDays';

/**
 * The days in calendar order, or what stands in for them while there are none.
 *
 * @returns The section.
 */
export function DayList() {
  const { projectId = '' } = useParams();
  const days = useDays(projectId);
  const create = useCreateDay(projectId);
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);

  const addDay = (className?: string) => (
    <Button
      variant="primary"
      className={className}
      onClick={() => {
        setAdding(true);
      }}
    >
      <Plus aria-hidden="true" strokeWidth={1.75} className="size-5" />
      Add shoot day
    </Button>
  );

  return (
    <section>
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-4">
        <h2 className="text-h2">Shoot days</h2>
        {days.data !== undefined && days.data.length > 0 && addDay()}
      </div>
      {days.isPending ? (
        <LoadingState label="Loading shoot days" />
      ) : days.isError ? (
        <ErrorState
          title="Shoot days could not be loaded"
          message={days.error.message}
          onRetry={() => void days.refetch()}
        />
      ) : days.data.length === 0 ? (
        <EmptyState title="No shoot days yet">
          <p>Add a day, then put your shots in order.</p>
          {addDay('mt-4')}
        </EmptyState>
      ) : (
        <ul className="grid gap-2">
          {days.data.map((day) => (
            <li
              key={day.id}
              className="relative flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-md border bg-surface p-4 hover:border-control-border"
            >
              <h3 className="text-h3">
                {/* The link covers the row, but screen readers hear only the date. */}
                <Link to={day.id} className="after:absolute after:inset-0">
                  {formatDay(day.date)}
                </Link>
              </h3>
              <span className="min-w-0 flex-1 wrap-anywhere text-text-secondary max-md:order-1 max-md:basis-full">
                {day.locationLabel}
              </span>
              <span className="text-text-secondary">
                Call <span className="font-mono text-data">{day.callTime}</span>
              </span>
              <span className="text-text-secondary">{countOf(day.shotCount, 'shot')}</span>
              {day.shotCount > 0 && <DayCheck dayId={day.id} />}
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <DayDialog
          previous={days.data?.at(-1)}
          onClose={() => {
            setAdding(false);
          }}
          onSave={async (values) => {
            const day = await create.mutateAsync(values);
            await navigate(day.id);
          }}
        />
      )}
    </section>
  );
}

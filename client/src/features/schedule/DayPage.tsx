/**
 * Page of one shoot day.
 *
 * @packageDocumentation
 */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { NotFoundPage } from '../../app/ErrorPages';
import { PageHeader } from '../../components/PageHeader';
import { ErrorState, LoadingState } from '../../components/states';
import { Button, buttonVariants } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { RequestError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDay } from '../../lib/format';
import { DayDialog } from '../days/DayDialog';
import { useDay, useDeleteDay, useUpdateDay } from '../days/useDays';
import { Planner } from './Planner';

/**
 * Date, meeting point and times of the day, with the planner below.
 *
 * @returns The page.
 */
export function DayPage() {
  const { dayId = '' } = useParams();
  const day = useDay(dayId);
  const update = useUpdateDay(dayId);
  const remove = useDeleteDay(dayId);
  const navigate = useNavigate();
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const close = () => {
    setOpen(null);
  };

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

  const { projectId, date, locationLabel, callTime, shootingStarts, plannedWrap } = day.data;
  const list = `/projects/${projectId}/days`;
  const title = formatDay(date);
  return (
    <>
      <Link
        to={list}
        className="inline-flex min-h-11 items-center rounded-sm text-accent-ink underline"
      >
        All shoot days
      </Link>
      <PageHeader title={title}>
        <div className="flex flex-wrap gap-2">
          <Link to="sheet" className={buttonVariants({ variant: 'primary' })}>
            Call sheet
          </Link>
          <Link to="onset" className={cn(buttonVariants())}>
            On set
          </Link>
          <Button
            onClick={() => {
              setOpen('edit');
            }}
          >
            Edit day
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setOpen('delete');
            }}
          >
            Delete day
          </Button>
        </div>
      </PageHeader>
      <div className="mb-6 grid gap-2">
        <p className="wrap-anywhere">{locationLabel}</p>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-text-secondary">
          {[
            ['Call', callTime],
            ['Shooting starts', shootingStarts],
            ['Planned wrap', plannedWrap],
          ].map(
            ([name, time]) =>
              time !== null && (
                <div key={name} className="flex items-baseline gap-2">
                  <dt>{name}</dt>
                  <dd className="font-mono text-data text-text">{time}</dd>
                </div>
              ),
          )}
        </dl>
      </div>
      <Planner day={day.data} />
      {open === 'edit' && (
        <DayDialog
          day={day.data}
          onClose={close}
          onSave={async (values) => {
            await update.mutateAsync(values);
            close();
          }}
        />
      )}
      {open === 'delete' && (
        <ConfirmDialog
          title={`Delete ${title}?`}
          action="Delete day"
          onClose={close}
          onConfirm={async () => {
            await remove.mutateAsync();
            await navigate(list, { replace: true });
          }}
        >
          Its shots stay in their scenes and can be planned on another day. This cannot be undone.
        </ConfirmDialog>
      )}
    </>
  );
}

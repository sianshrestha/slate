/**
 * Shots of a scene.
 *
 * @packageDocumentation
 */
import type { SceneWithShots } from '@slate/shared';
import { Pencil, StickyNote, Trash2 } from 'lucide-react';
import { StatusChip } from '../../components/StatusChip';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/cn';
import { formatDay } from '../../lib/format';
import { MOVEMENT_NAMES, SIZE_NAMES, STATUS_NAMES } from './vocabulary';

/** A shot in the list of scenes, with the day it is scheduled on. */
export type ListedShot = SceneWithShots['shots'][number];

/** Properties of {@link ShotTable}. */
export interface ShotTableProps {
  /** Number of the scene, for the name of the table. */
  sceneNumber: string;
  /** The shots in the order of the API. */
  shots: ListedShot[];
  /** Called to edit a shot. */
  onEdit: (shot: ListedShot) => void;
  /** Called to delete a shot. */
  onDelete: (shot: ListedShot) => void;
}

/** Fixed widths, so that the columns of all scenes line up. */
const COLUMNS = [
  ['Code', 'w-[16%]'],
  ['Size', 'w-[9%]'],
  ['Lens', 'w-[11%]'],
  ['Movement', 'w-[13%]'],
  ['Est.', 'w-[11%]'],
  ['Day', 'w-[13%]'],
  ['Status', 'w-[13%]'],
] as const;
const HEAD = 'px-2 py-2 text-left text-label text-text-secondary first:pl-4';
const CELL = 'md:px-2 md:py-1 md:first:pl-4';
/** On phones, everything but code and size goes to the second line. */
const DETAIL = 'max-md:order-2 max-md:text-text-secondary';

/**
 * A table on wide screens. On phones each row becomes a card: code and size on the first line, the
 * rest below. It is the same table, so screen readers get the same structure everywhere.
 *
 * @param props - Shots and what to do with them.
 * @returns The table.
 */
export function ShotTable(props: ShotTableProps) {
  const { sceneNumber, shots, onEdit, onDelete } = props;
  return (
    <table
      aria-label={`Shots of scene ${sceneNumber}`}
      className="w-full max-md:block md:table-fixed"
    >
      <thead className="bg-surface-sunken max-md:sr-only">
        <tr>
          {COLUMNS.map(([name, width]) => (
            <th key={name} scope="col" className={cn(HEAD, width)}>
              {name}
            </th>
          ))}
          <th scope="col" className={HEAD}>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody className="max-md:block">
        {shots.map((shot) => (
          <tr
            key={shot.id}
            className={cn(
              'border-t',
              'max-md:relative max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-1 max-md:py-3 max-md:pr-28 max-md:pl-4',
              // An empty item as wide as the row starts the second line.
              "max-md:before:order-1 max-md:before:basis-full max-md:before:content-['']",
            )}
          >
            <th scope="row" className={cn(CELL, 'text-left font-mono text-data font-semibold')}>
              <span className="inline-flex items-center gap-1.5">
                {shot.code}
                {shot.notes !== null && (
                  <>
                    <StickyNote
                      aria-hidden="true"
                      strokeWidth={1.75}
                      className="size-3.5 text-text-muted"
                    />
                    <span className="sr-only">, has notes</span>
                  </>
                )}
              </span>
            </th>
            <td className={CELL}>
              {shot.size === 'INSERT' ? (
                SIZE_NAMES.INSERT
              ) : (
                <abbr title={SIZE_NAMES[shot.size]} className="no-underline">
                  {shot.size}
                </abbr>
              )}
            </td>
            <td
              className={cn(
                CELL,
                DETAIL,
                'font-mono text-data',
                shot.lensMm === null && 'max-md:hidden',
              )}
            >
              {shot.lensMm === null ? '–' : `${shot.lensMm} mm`}
            </td>
            <td className={cn(CELL, DETAIL)}>{MOVEMENT_NAMES[shot.movement]}</td>
            <td className={cn(CELL, DETAIL, 'font-mono text-data')}>{shot.estMinutes} min</td>
            <td className={cn(CELL, DETAIL, shot.scheduledOn === null && 'max-md:hidden')}>
              {shot.scheduledOn === null ? '–' : formatDay(shot.scheduledOn.date)}
            </td>
            <td className={cn(CELL, DETAIL)}>
              {shot.status === 'PLANNED' ? (
                STATUS_NAMES.PLANNED
              ) : (
                <StatusChip variant={shot.status === 'DONE' ? 'success' : 'neutral'}>
                  {STATUS_NAMES[shot.status]}
                </StatusChip>
              )}
            </td>
            <td className="max-md:absolute max-md:top-2 max-md:right-2 md:py-1 md:pr-2 md:text-right">
              <div className="inline-flex">
                <Button
                  variant="ghost"
                  shape="icon"
                  aria-label={`Edit shot ${shot.code}`}
                  onClick={() => {
                    onEdit(shot);
                  }}
                >
                  <Pencil aria-hidden="true" strokeWidth={1.75} className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  shape="icon"
                  aria-label={`Delete shot ${shot.code}`}
                  onClick={() => {
                    onDelete(shot);
                  }}
                >
                  <Trash2 aria-hidden="true" strokeWidth={1.75} className="size-4" />
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

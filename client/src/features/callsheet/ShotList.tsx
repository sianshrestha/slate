/**
 * The shots of a call sheet.
 *
 * @packageDocumentation
 */
import type { ShootDayWithShots } from '@slate/shared';
import { StatusChip } from '../../components/StatusChip';
import { cn } from '../../lib/cn';
import { MOVEMENT_NAMES, SIZE_NAMES, STATUS_NAMES } from '../scenes/vocabulary';

/** Properties of {@link ShotList}. */
export interface ShotListProps {
  /** The day with its shots and their times. */
  day: ShootDayWithShots;
}

const HEAD = 'px-2 py-2 text-left text-label text-text-secondary';
const CELL = 'wide:px-2 wide:py-2 wide:align-top';
const DATA = 'font-mono text-data tabular-nums whitespace-nowrap';

/**
 * A table on wide screens and on paper, where its head is repeated on every page and no row is
 * split. On phones each row becomes a card.
 *
 * @param props - The day.
 * @returns The table.
 */
export function ShotList(props: ShotListProps) {
  const { shots, timeline } = props.day;
  const times = new Map(timeline.entries.map(({ shotId, startTime }) => [shotId, startTime]));
  return (
    <table aria-label="Shots in shooting order" className="block w-full wide:table">
      <thead className="sr-only bg-surface-sunken wide:not-sr-only print:[print-color-adjust:exact]">
        <tr>
          {['Time', 'Shot', 'Scene', 'Description', 'Lens', 'Est.'].map((name) => (
            <th key={name} scope="col" className={HEAD}>
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block wide:table-row-group">
        {shots.map(({ id, code, scene, size, movement, lensMm, estMinutes, notes, status }) => (
          <tr
            key={id}
            className="flex break-inside-avoid flex-wrap items-baseline gap-x-3 gap-y-1 border-b py-3 last:border-b-0 wide:table-row wide:py-0"
          >
            <td className={cn(CELL, DATA)}>{times.get(id)}</td>
            <th scope="row" className={cn(CELL, DATA, 'text-left font-semibold')}>
              {code}
            </th>
            <td className={cn(CELL, 'min-w-0 flex-1 wide:w-[30%]')}>
              <span className="font-medium whitespace-nowrap">
                {`${scene.number} · ${scene.setting} · ${scene.timeOfDay}`}
              </span>
              <span className="block wrap-anywhere text-text-secondary">{scene.locationName}</span>
            </td>
            <td className={cn(CELL, 'basis-full')}>
              {SIZE_NAMES[size]} · {MOVEMENT_NAMES[movement]}
              {status !== 'PLANNED' && (
                <span className="ml-2">
                  <StatusChip variant={status === 'DONE' ? 'success' : 'neutral'}>
                    {STATUS_NAMES[status]}
                  </StatusChip>
                </span>
              )}
              {notes !== null && (
                <span className="block text-body-sm wrap-anywhere whitespace-pre-line text-text-secondary">
                  {notes}
                </span>
              )}
            </td>
            <td className={cn(CELL, DATA, lensMm === null && 'max-md:hidden print:table-cell')}>
              {lensMm === null ? '–' : `${lensMm} mm`}
            </td>
            <td className={cn(CELL, DATA)}>{estMinutes} min</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

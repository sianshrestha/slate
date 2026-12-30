import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openScenes, placeAt } from '../src/features/schedule/order';
import { api } from './helpers/api';
import { dayAnswer, idOf, river, sunday } from './helpers/days';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira } from './helpers/session';

const PAGE = `/projects/${deutz.id}/days/${sunday.id}`;
const SAVE = `PUT /days/${sunday.id}/shots`;
const order = (...codes: string[]) => ({ shotIds: codes.map(idOf) });

const button = (name: string) => screen.findByRole('button', { name });
const click = async (name: string) => userEvent.click(await button(name));
const schedule = () => screen.getByRole('list', { name: 'Shots in shooting order' });
/**
 * Reads the schedule.
 *
 * @returns Start time and code of each shot, e.g. "09:00 4A".
 */
const rows = () =>
  within(schedule())
    .getAllByRole('listitem')
    .map((row) => /^(\d\d:\d\d)(\d[A-Z])/.exec(row.textContent)?.slice(1).join(' '));

/**
 * Holds back the answers to saved orders.
 *
 * @returns A function that lets the oldest waiting save fail with the given message.
 */
function failingSaves() {
  const waiting: ((response: Response) => void)[] = [];
  api.use(
    http.put('/api/days/:id/shots', () => new Promise<Response>((done) => waiting.push(done))),
  );
  return {
    waiting,
    fail: (message: string) => {
      waiting.shift()?.(
        HttpResponse.json({ error: { code: 'CONFLICT', message } }, { status: 409 }),
      );
    },
  };
}

beforeEach(() => {
  loggedInAs(mira);
  projectsAnswer(deutz);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('order of the shots', () => {
  it('T-UI-39 places new and scheduled shots', () => {
    const [a, b, c] = river.shots.map((shot) => ({ ...shot, scene: river }));
    if (!a || !b || !c) throw new Error('Three shots expected');
    expect(placeAt([a, b, c], a, 2)).toEqual([b, c, a]);
    expect(placeAt([a, b, c], c, 0)).toEqual([c, a, b]);
    expect(placeAt([a, b], c, 1)).toEqual([a, c, b]);
    expect(placeAt([], a, 0)).toEqual([a]);
  });

  it('T-UI-40 offers only shots without another day', () => {
    const [a, b, c] = river.shots;
    if (!a || !b || !c) throw new Error('Three shots expected');
    const elsewhere = { dayId: idOf('4B'), date: '2026-12-14' };
    const here = { dayId: sunday.id, date: sunday.date };
    const scene = {
      ...river,
      shots: [
        { ...a, scheduledOn: elsewhere },
        { ...b, scheduledOn: here },
        { ...c, scheduledOn: null },
      ],
    };
    const codes = (scheduled: Parameters<typeof openScenes>[2]) =>
      openScenes([scene], sunday.id, scheduled).flatMap(({ shots }) => shots.map((s) => s.code));
    expect(codes([])).toEqual(['4B', '4C']);
    expect(codes([{ ...b, scene: river }])).toEqual(['4C']);
  });
});

describe('day planner', () => {
  it('T-UI-41 shows the schedule with its times and what is left', async () => {
    dayAnswer('4A', '4C');
    renderApp(PAGE);
    expect(await button('Add shot 4B')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add shot 4A' })).not.toBeInTheDocument();
    expect(rows()).toEqual(['09:00 4A', '09:30 4C']);
    expect(screen.getByText(/wrap ≈/)).toHaveTextContent('2 shots · 50 min · wrap ≈ 09:50');
    expect(screen.queryByText(/min over/)).not.toBeInTheDocument();
  });

  it('T-UI-01 moves a shot at once and saves the whole order', async () => {
    const calls = dayAnswer('4A', '4B', '4C');
    const saves = failingSaves();
    renderApp(PAGE);
    await click('Move shot 4B up');
    // The API has not answered yet.
    expect(rows()).toEqual(['09:00 4B', '09:15 4A', '09:45 4C']);
    expect(screen.getByText('4B is now 1 of 3, at 09:00.')).toBeInTheDocument();
    await waitFor(() => expect(saves.waiting).toHaveLength(1));
    expect(calls).toEqual([]);
  });

  it('T-UI-02 undoes a change that could not be saved', async () => {
    dayAnswer('4A', '4B');
    const saves = failingSaves();
    renderApp(PAGE);
    await click('Move shot 4A down');
    expect(rows()).toEqual(['09:00 4B', '09:15 4A']);
    await waitFor(() => expect(saves.waiting).toHaveLength(1));
    saves.fail('One of the shots is already scheduled on another day.');
    expect(
      await screen.findByText(
        'One of the shots is already scheduled on another day. The change was undone.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(rows()).toEqual(['09:00 4A', '09:30 4B']));
    await click('Close message');
    expect(screen.queryByText(/The change was undone/)).not.toBeInTheDocument();
  });

  it('T-UI-42 sends quick changes one after the other and keeps the last', async () => {
    const calls = dayAnswer('4A', '4B', '4C');
    renderApp(PAGE);
    await click('Move shot 4C up');
    await click('Move shot 4C up');
    expect(rows()).toEqual(['09:00 4C', '09:20 4A', '09:50 4B']);
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls).toEqual([
      [SAVE, order('4A', '4C', '4B')],
      [SAVE, order('4C', '4A', '4B')],
    ]);
    expect(rows()).toEqual(['09:00 4C', '09:20 4A', '09:50 4B']);
  });

  it('T-UI-43 does not undo a newer change when an older one fails', async () => {
    dayAnswer('4A', '4B', '4C');
    const saves = failingSaves();
    renderApp(PAGE);
    await click('Move shot 4C up');
    await click('Move shot 4C up');
    await waitFor(() => expect(saves.waiting).toHaveLength(1));
    saves.fail('Refused.');
    // The second one is sent only now.
    await waitFor(() => expect(saves.waiting).toHaveLength(1));
    expect(rows()).toEqual(['09:00 4C', '09:20 4A', '09:50 4B']);
    expect(screen.queryByText(/undone/)).not.toBeInTheDocument();
  });

  it('T-UI-44 keeps the first and the last shot where they are', async () => {
    const calls = dayAnswer('4A', '4B');
    renderApp(PAGE);
    expect(await button('Move shot 4A up')).toHaveAttribute('aria-disabled', 'true');
    expect(await button('Move shot 4B down')).toHaveAttribute('aria-disabled', 'true');
    await click('Move shot 4A up');
    await click('Move shot 4B down');
    expect(rows()).toEqual(['09:00 4A', '09:30 4B']);
    expect(calls).toEqual([]);
  });

  it('T-UI-45 adds shots at the end and moves the focus on', async () => {
    const calls = dayAnswer('4C');
    renderApp(PAGE);
    await click('Add shot 4A');
    expect(screen.getByText('4A added · 09:20–09:50')).toBeInTheDocument();
    expect(await button('Add shot 4B')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(rows()).toEqual(['09:00 4C', '09:20 4A', '09:50 4B']);
    expect(screen.getByRole('heading', { name: 'Unscheduled shots' })).toHaveFocus();
    expect(screen.getByText('Every shot has a day.')).toBeInTheDocument();
    // 09:00 plus 65 minutes, with a planned wrap at 10:00.
    expect(screen.getByText('5 min over')).toBeInTheDocument();
    await waitFor(() => expect(calls.at(-1)).toEqual([SAVE, order('4C', '4A', '4B')]));
  });

  it('T-UI-46 takes a shot off the day, after which it can be added again', async () => {
    const calls = dayAnswer('4A');
    renderApp(PAGE);
    await click('Take shot 4A off the day');
    expect(screen.getByRole('heading', { name: 'Schedule' })).toHaveFocus();
    expect(await button('Add shot 4A')).toBeInTheDocument();
    expect(schedule()).toHaveTextContent('Nothing planned yet.');
    await waitFor(() => expect(calls).toEqual([[SAVE, order()]]));
  });

  it('T-UI-47 switches between the two lists on a phone', async () => {
    dayAnswer('4A');
    renderApp(PAGE);
    const add = await button('Add shots (2)');
    expect(add).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(add);
    expect(add).toHaveAttribute('aria-pressed', 'true');
    expect(await button('Schedule (1)')).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('dragging', () => {
  /**
   * Picks up a shot with the keyboard and waits until the library knows where it is. Before that,
   * it ignores the arrow keys.
   *
   * @param handle - The handle of the shot.
   * @param position - What is announced then, e.g. "4A at position 1 of 3, 09:00."
   * @param lastHeight - Height of the last row.
   */
  const pickUp = async (handle: HTMLElement, position: string, lastHeight = 50) => {
    layOut(lastHeight);
    handle.focus();
    fireEvent.keyDown(handle, { code: 'Space' });
    expect(await screen.findByText(position)).toBeInTheDocument();
    // It listens for keys from the next task on.
    await act(() => new Promise((done) => setTimeout(done)));
  };

  /**
   * Gives the rows a place on the screen, because jsdom has no layout: unscheduled shots on the
   * left, the schedule on the right, 60 pixels per row.
   *
   * @param lastHeight - Height of the last row, which can be taller if its text needs more lines.
   */
  const layOut = (lastHeight: number) => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const list = screen.queryByRole('list', { name: 'Shots in shooting order' });
      if (this === list)
        return new DOMRect(500, 0, 400, 60 * (list.children.length - 1) + lastHeight);
      if (this.parentElement === list && list) {
        const height = this === list.lastElementChild ? lastHeight : 50;
        return new DOMRect(500, 60 * [...list.children].indexOf(this), 400, height);
      }
      // The copy that follows the pointer starts where the library puts it: over the original.
      const copy = this.closest<HTMLElement>('[style*="position: fixed"]');
      if (copy?.style.top) {
        const { left, top, width, height } = copy.style;
        return new DOMRect(...[left, top, width, height].map(parseFloat));
      }
      return new DOMRect(0, 0, 400, 50);
    });
  };

  it('T-UI-49 moves a shot with the keyboard, showing its new time before the drop', async () => {
    const calls = dayAnswer('4A', '4B', '4C');
    renderApp(PAGE);
    const handle = await button('Move shot 4A');
    await pickUp(handle, '4A at position 1 of 3, 09:00.');
    fireEvent.keyDown(handle, { code: 'ArrowDown' });
    expect(await screen.findByText('4A at position 2 of 3, 09:15.')).toBeInTheDocument();
    expect(rows()).toEqual(['09:15 4A', '09:00 4B', '09:45 4C']);
    expect(calls).toEqual([]);
    fireEvent.keyDown(handle, { code: 'Space' });
    await waitFor(() => expect(calls).toEqual([[SAVE, order('4B', '4A', '4C')]]));
    expect(rows()).toEqual(['09:00 4B', '09:15 4A', '09:45 4C']);
  });

  it('T-UI-52 moves up one row for each key press', async () => {
    const calls = dayAnswer('4A', '4B', '4C');
    renderApp(PAGE);
    const handle = await button('Move shot 4C');
    await pickUp(handle, '4C at position 3 of 3, 09:45.', 110);
    fireEvent.keyDown(handle, { code: 'ArrowUp' });
    expect(await screen.findByText('4C at position 2 of 3, 09:30.')).toBeInTheDocument();
    fireEvent.keyDown(handle, { code: 'Space' });
    await waitFor(() => expect(calls).toEqual([[SAVE, order('4A', '4C', '4B')]]));
  });

  it('T-UI-50 leaves everything as it was after Escape', async () => {
    const calls = dayAnswer('4A', '4B');
    renderApp(PAGE);
    const handle = await button('Move shot 4A');
    await pickUp(handle, '4A at position 1 of 2, 09:00.');
    fireEvent.keyDown(handle, { code: 'ArrowDown' });
    await waitFor(() => expect(rows()).toEqual(['09:15 4A', '09:00 4B']));
    fireEvent.keyDown(handle, { code: 'Escape' });
    await waitFor(() => expect(rows()).toEqual(['09:00 4A', '09:30 4B']));
    expect(calls).toEqual([]);
  });

  it.each([
    ['before the first shot', 600, 10, ['09:15 4A', '09:45 4C'], ['4B', '4A', '4C']],
    ['after the last shot', 600, 100, ['09:00 4A', '09:30 4C'], ['4A', '4C', '4B']],
    ['beside the schedule', 100, 40, ['09:00 4A', '09:30 4C'], null],
  ])('T-UI-51 drops a new shot %s', async (_where, x, y, during, expected) => {
    const calls = dayAnswer('4A', '4C');
    renderApp(PAGE);
    const row = (await button('Add shot 4B')).closest('li');
    const handle = row?.querySelector('span[aria-hidden]');
    if (!handle) throw new Error('No handle');
    layOut(50);
    fireEvent.mouseDown(handle, { button: 0, clientX: 20, clientY: 25 });
    fireEvent.mouseMove(document, { clientX: 40, clientY: 25 });
    // The copy that follows the pointer.
    await waitFor(() => expect(screen.getAllByText('4B')).toHaveLength(2));
    // Crosses the schedule first, so that every case ends with a real change.
    await waitFor(() => {
      fireEvent.mouseMove(document, { clientX: 600, clientY: 10 });
      expect(rows()).toEqual(['09:15 4A', '09:45 4C']);
    });
    fireEvent.mouseMove(document, { clientX: x, clientY: y });
    await waitFor(() => expect(rows()).toEqual(during));
    fireEvent.mouseUp(document, { clientX: x, clientY: y });
    await waitFor(() => expect(screen.getAllByText('4B')).toHaveLength(1));
    if (expected) await waitFor(() => expect(calls).toEqual([[SAVE, order(...expected)]]));
    else expect(calls).toEqual([]);
  });
});

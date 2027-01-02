import { computeTimeline, type Shot, type ShootDayWithShots } from '@slate/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { measure } from '../src/features/onset/progress';
import { api, heldAnswer } from './helpers/api';
import { dayAnswer, idOf, river, sunday } from './helpers/days';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira } from './helpers/session';

const DAY = `/projects/${deutz.id}/days/${sunday.id}`;
const ONSET = `${DAY}/onset`;

/**
 * A moment on the day of the shoot.
 *
 * @param time - Clock in Cologne.
 * @returns The moment.
 */
const at = (time: string) => new Date(`2026-12-13T${time}:00+01:00`);

/**
 * The day with 4A (09:00–09:30), 4B (09:30–09:45) and 4C (09:45–10:05).
 *
 * @param marks - For 4A, 4B and 4C: when it was done, or its status.
 * @returns The day.
 */
function shootDay(...marks: (string | Date)[]): ShootDayWithShots {
  const shots = river.shots.map((shot, index) => {
    const mark = marks[index] ?? 'PLANNED';
    const changes: Partial<Shot> =
      mark instanceof Date
        ? { status: 'DONE', doneAt: mark.toISOString() }
        : { status: mark as Shot['status'], doneAt: null };
    return { ...shot, ...changes, scene: river };
  });
  return { ...sunday, shots, timeline: computeTimeline(sunday, shots) };
}

describe('progress of a shoot day', () => {
  const standing = (day: ShootDayWithShots, now: Date) => {
    const { standing: result, wrapTime } = measure(day, now);
    return [result?.text.replaceAll('\u00a0', ' '), wrapTime];
  };

  it('T-UI-79 counts done and cut shots and finds the next one', () => {
    expect(measure(shootDay(at('09:30'), 'CUT'), at('09:31'))).toMatchObject({
      done: 1,
      cut: 1,
      total: 2,
      next: { code: '4C' },
    });
    // A shot that was skipped stays the next one.
    expect(measure(shootDay('PLANNED', at('09:15')), at('09:20')).next?.code).toBe('4A');
    expect(measure(shootDay('CUT', 'CUT', 'CUT'), at('09:20'))).toEqual({
      done: 0,
      cut: 3,
      total: 0,
      next: null,
      standing: null,
      wrapTime: null,
    });
  });

  it.each([
    ['the day before', [], new Date('2026-12-12T20:00:00+01:00'), 'Starts Sun 13 Dec, 09:00'],
    ['before the start', [], at('08:59'), 'Starts 09:00'],
    ['first shot running', [], at('09:30'), 'On time'],
    ['first shot takes too long', [], at('09:42'), '12 min behind', '10:17'],
    ['first shot done on time', [at('09:30')], at('09:31'), 'On time'],
    ['first shot done early', [at('09:20')], at('09:22'), '10 min ahead', '09:55'],
    ['still ahead while the next one runs', [at('09:20')], at('09:35'), '10 min ahead', '09:55'],
    ['the lead is used up', [at('09:20')], at('09:45'), 'On time'],
    ['late, and still late after "done"', [at('09:50')], at('09:51'), '20 min behind', '10:25'],
    ['the next one is late as well', [at('09:50')], at('10:10'), '25 min behind', '10:30'],
    ['over an hour late', [], at('10:45'), '1 h 15 min behind', '11:20'],
    ['a cut shot saves its time', ['PLANNED', 'CUT'], at('09:10'), '15 min ahead', '09:50'],
    ['started before the plan', [at('08:50')], at('08:51'), '40 min ahead', '09:25'],
  ] as const)('T-UI-80 compares with the plan: %s', (_case, marks, now, text, wrap?: string) => {
    expect(standing(shootDay(...marks), now)).toEqual([text, wrap ?? '10:05']);
  });

  it('T-UI-81 says how the day ended, and nothing strange after it', () => {
    const marks = [at('09:30'), at('09:50'), at('10:00')];
    expect(standing(shootDay(...marks), at('18:00'))).toEqual(['5 min ahead', null]);
    const nextDay = new Date('2026-12-14T09:00:00+01:00');
    expect(standing(shootDay(at('09:30')), nextDay)).toEqual(['Day is over', null]);
    // Ticked off the day after: that is not when they were shot.
    expect(standing(shootDay(nextDay, nextDay, nextDay), nextDay)).toEqual([undefined, null]);
  });

  it('T-UI-82 ignores times that are missing or from an earlier day', () => {
    expect(standing(shootDay('DONE'), at('09:40'))).toEqual(['5 min ahead', '10:00']);
    const earlier = shootDay(new Date('2026-12-10T12:00:00+01:00'));
    expect(standing(earlier, at('08:00'))).toEqual(['Starts 09:00', '10:05']);
  });
});

describe('on-set mode', () => {
  const progress = () => screen.findByRole('region', { name: 'Progress' });
  const toggle = (name: string) => screen.findByRole('button', { name });
  const setTime = (time: string) => {
    vi.setSystemTime(at(time));
    fireEvent(document, new Event('visibilitychange'));
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: at('09:10') });
    loggedInAs(mira);
    projectsAnswer(deutz);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('T-UI-83 opens from the planner in the night theme and returns to the day theme', async () => {
    document.documentElement.dataset.theme = 'day';
    dayAnswer('4B', '4C');
    const router = renderApp(DAY);
    await userEvent.click(await screen.findByRole('link', { name: 'On set' }));

    expect(await screen.findByRole('heading', { name: 'On set · Sun 13 Dec' })).toBeVisible();
    expect(router.state.location.pathname).toBe(ONSET);
    expect(document.documentElement.dataset.theme).toBe('night');

    await userEvent.click(await screen.findByRole('link', { name: 'Back to the planner' }));
    await screen.findByRole('heading', { name: 'Sun 13 Dec' });
    expect(document.documentElement.dataset.theme).toBe('day');
    await screen.findByText('All clear');
  });

  it('T-UI-84 ticks a shot off at once and saves it', async () => {
    const calls = dayAnswer('4B', '4C');
    const saving = heldAnswer();
    renderApp(ONSET);
    const region = await progress();
    expect(region).toHaveTextContent('0/2 done');
    expect(within(region).getByText('On time')).toBeVisible();
    expect((await screen.findAllByRole('listitem'))[0]).toHaveAttribute('aria-current', 'step');

    api.use(
      http.patch('/api/shots/:id', async () => {
        await saving.answer;
        return undefined; // the day's own answer follows
      }),
    );
    await userEvent.click(await toggle('Done, shot 4B'));
    expect(await toggle('Done, shot 4B')).toHaveAttribute('aria-pressed', 'true');
    expect(region).toHaveTextContent('1/2 done');
    expect(region).toHaveTextContent('5 min ahead');
    expect(region).toHaveTextContent('Saving…');
    expect(within(region).getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1 of 2');
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
    expect(calls).toEqual([]);

    saving.release();
    await waitFor(() => expect(region).not.toHaveTextContent('Saving…'));
    expect(calls).toEqual([[`PATCH /shots/${idOf('4B')}`, { status: 'DONE' }]]);
    expect(region).toHaveTextContent('1/2 done');
  });

  it('T-UI-85 takes a mark back and changes done to cut, also before it is saved', async () => {
    const calls = dayAnswer('4B', '4C');
    const saving = heldAnswer();
    api.use(
      http.patch('/api/shots/:id', async () => {
        await saving.answer;
        return undefined;
      }),
    );
    renderApp(ONSET);
    const region = await progress();
    await userEvent.click(await toggle('Done, shot 4B'));
    await userEvent.click(await toggle('Done, shot 4B'));
    expect(region).toHaveTextContent('0/2 done');
    await userEvent.click(await toggle('Done, shot 4B'));
    await userEvent.click(await toggle('Cut, shot 4B'));
    expect(region).toHaveTextContent('0/1 done · 1 cut');
    expect(await toggle('Done, shot 4B')).toHaveAttribute('aria-pressed', 'false');

    saving.release();
    await waitFor(() => expect(region).not.toHaveTextContent('Saving…'));
    expect(calls.map(([, body]) => body)).toEqual(
      ['DONE', 'PLANNED', 'DONE', 'CUT'].map((status) => ({ status })),
    );
    expect(region).toHaveTextContent('0/1 done · 1 cut');
  });

  it('T-UI-86 takes back only the mark that could not be saved', async () => {
    dayAnswer('4B', '4C');
    const first = heldAnswer();
    api.use(
      http.patch(`/api/shots/${idOf('4B')}`, async () => {
        await first.answer;
        return HttpResponse.json(
          { error: { code: 'INTERNAL', message: 'Something went wrong on the server.' } },
          { status: 500 },
        );
      }),
    );
    renderApp(ONSET);
    await userEvent.click(await toggle('Done, shot 4B'));
    await userEvent.click(await toggle('Done, shot 4C'));
    expect(await progress()).toHaveTextContent('2/2 done');

    first.release();
    expect(await screen.findByText(/The shot was not marked\./)).toBeVisible();
    expect(await toggle('Done, shot 4B')).toHaveAttribute('aria-pressed', 'false');
    expect(await toggle('Done, shot 4C')).toHaveAttribute('aria-pressed', 'true');
    await waitFor(async () => expect(await progress()).not.toHaveTextContent('Saving…'));
    expect(await progress()).toHaveTextContent('1/2 done');
  });

  it('T-UI-87 follows the clock, also after the phone was locked', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: at('09:10') });
    dayAnswer('4B', '4C');
    renderApp(ONSET);
    const region = await progress();
    expect(region).toHaveTextContent('On time');
    act(() => {
      vi.advanceTimersByTime(7 * 60_000);
    });
    expect(region).toHaveTextContent('2 min behind');
    expect(region).toHaveTextContent('Wrap ≈ 09:37');

    setTime('09:20');
    expect(region).toHaveTextContent('5 min behind');
  });

  it('T-UI-88 jumps to the next shot and shows its notes', async () => {
    const shots = shootDay('PLANNED', 'PLANNED');
    dayAnswer('4A', '4B');
    api.use(http.get('/api/days/:id', () => HttpResponse.json(shots)));
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    renderApp(ONSET);
    expect(await screen.findByText('Skyline in the back')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Next: 4A' }));
    expect(scroll.mock.contexts[0]).toHaveTextContent('4A');
    scroll.mockRestore();
  });

  it('T-UI-89 refreshes the planner and its check after a shot was cut', async () => {
    dayAnswer('4B', '4C');
    let checks = 0;
    api.use(
      http.get('/api/days/:id/conditions', () => {
        checks += 1;
        return undefined;
      }),
    );
    renderApp(DAY);
    await screen.findByText('All clear');
    await userEvent.click(await screen.findByRole('link', { name: 'On set' }));
    await userEvent.click(await toggle('Cut, shot 4B'));
    await waitFor(async () => expect(await progress()).not.toHaveTextContent('Saving…'));
    await userEvent.click(screen.getByRole('link', { name: 'Back to the planner' }));
    await screen.findByText('All clear');
    await waitFor(() => expect(checks).toBe(2));
  });

  it('T-UI-90 handles a day without shots, an unknown day and a failure', async () => {
    dayAnswer();
    const router = renderApp(ONSET);
    expect(await screen.findByText('No shots planned')).toBeVisible();

    await act(() => router.navigate(ONSET.replace(sunday.id, idOf('4A'))));
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible();

    api.use(http.get('/api/days/:id', () => HttpResponse.error()));
    await act(() => router.navigate(ONSET.replace(sunday.id, idOf('4B'))));
    expect(await screen.findByText('The shoot day could not be loaded')).toBeVisible();
    dayAnswer('4B');
    api.use(http.get('/api/days/:id', () => HttpResponse.json(shootDay('PLANNED'))));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await progress()).toHaveTextContent('0/3 done');
  });

  it('T-UI-91 still reports a failed change of the order while a shot is ticked off', async () => {
    const calls = dayAnswer('4B', '4C');
    const saving = heldAnswer();
    api.use(
      http.put('/api/days/:id/shots', async () => {
        await saving.answer;
        return HttpResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Shoot day not found.' } },
          { status: 404 },
        );
      }),
    );
    renderApp(DAY);
    await userEvent.click(await screen.findByRole('button', { name: 'Move shot 4C up' }));
    await userEvent.click(screen.getByRole('link', { name: 'On set' }));
    await userEvent.click(await toggle('Done, shot 4B'));
    expect(calls).toEqual([]);

    saving.release();
    expect(await screen.findByText(/The change was undone\./)).toBeVisible();
    await waitFor(async () => expect(await progress()).not.toHaveTextContent('Saving…'));
    expect(await progress()).toHaveTextContent('1/2 done');
  });
});

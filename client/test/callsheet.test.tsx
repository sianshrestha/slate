import type { DayConditions, HourlyForecast, ShootDaySummary, Warning } from '@slate/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayNumber, sunTimes, weatherSummary, workload } from '../src/features/callsheet/facts';
import { api, heldAnswer } from './helpers/api';
import { calm, conditionsAnswer } from './helpers/conditions';
import { dayAnswer, idOf, river, sunday } from './helpers/days';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira } from './helpers/session';

const DAY = `/projects/${deutz.id}/days/${sunday.id}`;
const SHEET = `${DAY}/sheet`;

const dark: Warning = {
  rule: 'DAYLIGHT',
  severity: 'error',
  shotIds: [idOf('4A')],
  message: 'Sc. 4 is EXT·DAY but 4A runs until 16:40; sunset is 16:26.',
};
const later: Warning = {
  rule: 'FORECAST',
  severity: 'info',
  shotIds: [],
  message: 'Forecast available from 29 Nov. Sun times are exact.',
};

const print = vi.fn();
const printButton = () => screen.findByRole('button', { name: 'Print call sheet' });
const ready = async () => {
  const button = await printButton();
  await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled'));
  return button;
};

beforeEach(() => {
  loggedInAs(mira);
  projectsAnswer(deutz);
  print.mockClear();
  vi.stubGlobal('print', print);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('facts of a call sheet', () => {
  const hour = (values: Partial<HourlyForecast>): HourlyForecast => ({
    ...(calm.forecast.hours[0] as HourlyForecast),
    ...values,
  });

  it('T-UI-68 sums up the weather with the worst values', () => {
    expect(weatherSummary([])).toBeNull();
    expect(
      weatherSummary([
        hour({ temperatureC: 3.6, rainProbability: 27, gustsKmh: 41.6 }),
        hour({ temperatureC: 2.9, rainProbability: 33, gustsKmh: 28 }),
      ]),
    ).toBe('3–4\u00a0°C · rain up to 33% · gusts up to 42\u00a0km/h');
    expect(
      weatherSummary([
        hour({ temperatureC: -3, rainProbability: null }),
        hour({ temperatureC: 1, rainProbability: null }),
      ]),
    ).toContain('-3 to 1\u00a0°C · chance of rain not known yet');
    expect(weatherSummary([hour({ temperatureC: 5 })])).toContain('5\u00a0°C');
  });

  it('T-UI-69 names the times of the light, also without a sunset', () => {
    expect(sunTimes(calm.sun).map(([, time]) => time)).toEqual([
      '08:26',
      '08:26–09:22',
      '15:31–16:26',
      '16:26',
      '17:06',
    ]);
    const polar = { ...calm.sun, sunrise: null, sunset: null };
    expect(sunTimes(polar).map(([, time]) => time)).toEqual(['–', '–', '–', '–', '17:06']);
  });

  it('T-UI-70 counts days and working time', () => {
    const days = ['a', 'b'].map((id) => ({ id }) as ShootDaySummary);
    expect(dayNumber(days, 'b')).toBe('Day 2 of 2');
    expect(dayNumber(days, 'c')).toBeNull();
    expect(workload(5, 255)).toBe('5 shots · 4\u00a0h 15\u00a0min');
    expect(workload(1, 45)).toBe('1 shot · 45\u00a0min');
    expect(workload(2, 120)).toBe('2 shots · 2\u00a0h');
  });
});

describe('call sheet', () => {
  it('T-UI-71 is reached from the planner and shows the day', async () => {
    dayAnswer('4B', '4A');
    conditionsAnswer([later, dark]);
    renderApp(DAY);
    await userEvent.click(await screen.findByRole('link', { name: 'Call sheet' }));
    await ready();

    const sheet = within(screen.getByRole('article'));
    expect(sheet.getByRole('heading', { level: 1 })).toHaveTextContent(deutz.title);
    expect(sheet.getByText('Call sheet · Day 1 of 1 · Sun 13 Dec 2026')).toBeInTheDocument();
    expect(sheet.getByText('08:00').closest('p')).toHaveTextContent('Call 08:00');
    expect(sheet.getByText(`Meeting point: ${sunday.locationLabel}`)).toBeInTheDocument();
    expect(sheet.getByText('Estimated wrap').parentElement).toHaveTextContent('09:45');
    expect(sheet.getByText('Planned wrap').parentElement).toHaveTextContent('10:00');
    expect(sheet.getByText('2 shots · 45 min')).toBeInTheDocument();
    // 09:00 is the only hour of the shoot.
    expect(sheet.getByText(/^8 °C · rain up to 20%/)).toHaveTextContent('Open-Meteo.com');

    const [, first, second] = sheet.getAllByRole('row').map((row) => row.textContent);
    expect(first).toMatch(/^09:004B/);
    expect(second).toMatch(/^09:154A4 · EXT · DAY/);

    const warnings = within(sheet.getByRole('list', { name: 'Warnings' })).getAllByRole('listitem');
    expect(warnings.map((item) => item.textContent)).toEqual([
      `No daylight${dark.message}`,
      `Forecast gaps${later.message}`,
    ]);
    expect(document.title).toBe(`Call sheet Sun 13 Dec · ${deutz.title} · Slate`);

    await userEvent.click(screen.getByRole('link', { name: 'Back to the planner' }));
    expect(await screen.findByRole('heading', { name: 'Schedule' })).toBeInTheDocument();
  });

  it('T-UI-72 names notes, cut shots and missing lenses', async () => {
    dayAnswer('4A');
    const [shot] = river.shots;
    api.use(
      http.get('/api/days/:id', () =>
        HttpResponse.json({
          ...sunday,
          shots: [{ ...shot, scene: river, lensMm: null, status: 'CUT', notes: 'Wet the ground' }],
          timeline: {
            entries: [],
            wrap: '2026-12-13T08:30:00.000Z',
            wrapTime: '09:30',
            totalMinutes: 30,
            overrunMinutes: null,
          },
        }),
      ),
    );
    renderApp(SHEET);
    await ready();
    const row = screen.getByRole('row', { name: /4A/ });
    expect(row).toHaveTextContent('Cut');
    expect(row).toHaveTextContent('Wet the ground');
    expect(within(row).getAllByRole('cell')[3]).toHaveTextContent('–');
  });

  it('T-UI-73 prints only when everything has arrived', async () => {
    dayAnswer('4A');
    const held = heldAnswer<DayConditions>();
    api.use(http.get('/api/days/:id/conditions', async () => HttpResponse.json(await held.answer)));
    renderApp(SHEET);
    const button = await printButton();
    expect(await screen.findByText('Not checked yet …')).toBeInTheDocument();
    await screen.findByText(/Day 1 of 1/);
    await userEvent.click(button, { pointerEventsCheck: 0 });
    expect(print).not.toHaveBeenCalled();
    held.release(calm);
    await userEvent.click(await ready());
    expect(print).toHaveBeenCalledOnce();
  });

  it('T-UI-74 waits for a change that is still being saved', async () => {
    dayAnswer('4A', '4B');
    renderApp(DAY);
    await screen.findByText('All clear');
    const held = heldAnswer();
    api.use(
      http.put('/api/days/:id/shots', async () => {
        await held.answer;
        // No answer of its own: the next handler saves the order.
        return undefined;
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Move shot 4B up' }));
    await userEvent.click(screen.getByRole('link', { name: 'Call sheet' }));
    expect(await printButton()).toHaveAttribute('aria-disabled', 'true');
    held.release();
    await ready();
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(/^09:004B/);
  });

  it('T-UI-75 says on the sheet that the check failed', async () => {
    dayAnswer('4A');
    api.use(
      http.get('/api/days/:id/conditions', () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'Broken.' } }, { status: 400 }),
      ),
    );
    renderApp(SHEET);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Not checkedLight and weather could not be checked. Broken.',
    );
    await ready();
    conditionsAnswer([dark]);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(dark.message)).toBeInTheDocument();
  });

  it('T-UI-76 takes the time when the browser prints', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 12, 9, 0) });
    dayAnswer('4A');
    renderApp(SHEET);
    await ready();
    expect(screen.getByText(/printed/)).toHaveTextContent('printed 12 Dec, 09:00');
    vi.setSystemTime(new Date(2026, 11, 12, 18, 30));
    act(() => {
      window.dispatchEvent(new Event('beforeprint'));
    });
    expect(screen.getByText(/printed/)).toHaveTextContent('printed 12 Dec, 18:30');
  });

  it('T-UI-77 works for a day without shots', async () => {
    dayAnswer();
    renderApp(SHEET);
    await ready();
    expect(screen.getByText('No shots are planned for this day yet.')).toBeInTheDocument();
    expect(screen.queryByText('Estimated wrap')).not.toBeInTheDocument();
  });

  it('T-UI-78 shows "not found" for an unknown day', async () => {
    dayAnswer();
    renderApp(`/projects/${deutz.id}/days/00000000-0000-4000-8000-000000000999/sheet`);
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

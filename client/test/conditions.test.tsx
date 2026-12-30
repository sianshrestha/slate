import type { DayConditions, Warning } from '@slate/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { placeOn, shownPeriod } from '../src/features/conditions/band';
import { nameOf } from '../src/features/conditions/findings';
import { api } from './helpers/api';
import { calm, conditionsAnswer } from './helpers/conditions';
import { dayAnswer, idOf, sunday } from './helpers/days';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { riverside, scenesAnswer } from './helpers/scenes';
import { loggedInAs, mira } from './helpers/session';

const LIST = `/projects/${deutz.id}/days`;
const PAGE = `${LIST}/${sunday.id}`;

const dark: Warning = {
  rule: 'DAYLIGHT',
  severity: 'error',
  shotIds: [idOf('4A')],
  message: 'Sc. 4 is EXT·DAY but 4A runs until 16:40; sunset is 16:26.',
};
const rain: Warning = {
  rule: 'RAIN',
  severity: 'warning',
  shotIds: [idOf('4A'), idOf('4B')],
  message: '60% chance of rain 09:00–10:00 during 4A, 4B.',
};
const golden: Warning = {
  rule: 'GOLDEN_HOUR',
  severity: 'positive',
  shotIds: [idOf('4A')],
  message: '4A in golden hour (08:26–09:22).',
};
const later: Warning = {
  rule: 'FORECAST',
  severity: 'info',
  shotIds: [],
  message: 'Forecast available from 29 Nov. Sun times are exact.',
};

const panel = async () => {
  const heading = await screen.findByRole('heading', { name: 'Conditions' });
  return within(heading.closest('section') as HTMLElement);
};
const row = async (code: string) => {
  const handle = await screen.findByRole('button', { name: `Move shot ${code}` });
  return within(handle.closest('li') as HTMLElement);
};

beforeEach(() => {
  loggedInAs(mira);
  projectsAnswer(deutz);
});

describe('sun band', () => {
  const entry = (start: string, end: string) => ({
    shotId: idOf('4A'),
    start: `2026-12-13T${start}:00.000Z`,
    end: `2026-12-13T${end}:00.000Z`,
    startTime: '',
    endTime: '',
  });
  const hours = (conditions: DayConditions, ...entries: ReturnType<typeof entry>[]) => {
    const { start, end } = shownPeriod(conditions, entries);
    return [start, end].map((ms) => new Date(ms).toISOString().slice(8, 16));
  };

  it('T-UI-53 shows dawn to dusk, and more if shots lie outside', () => {
    expect(hours(calm)).toEqual(['13T06:17', '13T16:36']);
    expect(hours(calm, entry('10:00', '11:00'))).toEqual(['13T06:17', '13T16:36']);
    expect(hours(calm, entry('05:00', '20:00'))).toEqual(['13T04:30', '13T20:30']);
    // Never beyond the light that is known.
    expect(hours(calm, entry('10:00', '22:50'))).toEqual(['13T06:17', '13T23:00']);
    // In polar summer there is no dawn.
    const polar = { ...calm, sun: { ...calm.sun, civilDawn: null, civilDusk: null } };
    expect(hours(polar)).toEqual(['12T23:00', '13T23:00']);
  });

  it('T-UI-54 places a period and cuts off what lies outside', () => {
    const time = (hour: number) => new Date(hour * 3_600_000).toISOString();
    const shown = { start: 10 * 3_600_000, end: 20 * 3_600_000 };
    expect(placeOn(shown, time(12), time(15))).toEqual({ left: 20, width: 30 });
    expect(placeOn(shown, time(8), time(11))).toEqual({ left: 0, width: 10 });
    expect(placeOn(shown, time(19), time(25))).toEqual({ left: 90, width: 10 });
    expect(placeOn(shown, time(8), time(10))).toBeNull();
  });

  it('T-UI-55 marks a shot in the dark', async () => {
    dayAnswer('4A', '4B');
    conditionsAnswer([dark, rain]);
    renderApp(PAGE);
    const block = (code: string) => document.querySelector(`[data-shot="${code}"]`);
    await waitFor(() => expect(block('4A')).toHaveClass('border-danger'));
    expect(block('4B')).toHaveClass('border-text');
    expect(block('4B')).toHaveAttribute('title', '4B 09:30–09:45');
  });
});

describe('conditions of a day', () => {
  it('T-UI-56 lists the most serious finding first, with light and forecast', async () => {
    dayAnswer('4A', '4B');
    conditionsAnswer([golden, later, rain, dark]);
    renderApp(PAGE);
    expect(await screen.findByText('2 problems found')).toBeInTheDocument();
    const conditions = await panel();
    const items = conditions.getAllByRole('listitem').map((item) => item.textContent);
    expect(items.slice(0, 4)).toEqual([
      `No daylight${dark.message}`,
      `Rain risk${rain.message}`,
      `Forecast gaps${later.message}`,
      `Golden hour${golden.message}`,
    ]);
    expect(items[4]).toBe('Night00:00–07:47');
    // Shooting lasts from 09:00 to 09:45.
    const [, ...rows] = conditions.getAllByRole('row').map((line) => line.textContent);
    expect(rows).toEqual(['09:00820%24']);
    expect(conditions.getByRole('link', { name: 'Open-Meteo.com' })).toBeInTheDocument();
  });

  it('T-UI-03 names the worst finding of a shot and explains it on request', async () => {
    dayAnswer('4A', '4B', '4C');
    conditionsAnswer([golden, rain, dark]);
    renderApp(PAGE);
    const first = await row('4A');
    const chip = await first.findByRole('button', { name: 'Shot 4A: No daylight +2' });
    expect(chip.querySelector('svg')).toBeInTheDocument();
    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(first.getByText(dark.message)).not.toBeVisible();
    await userEvent.click(chip);
    expect(chip).toHaveAttribute('aria-expanded', 'true');
    for (const { message } of [dark, rain, golden]) expect(first.getByText(message)).toBeVisible();
    expect((await row('4B')).getByRole('button', { name: 'Shot 4B: Rain risk' })).toBeVisible();
    expect((await row('4C')).queryByRole('button', { name: /^Shot 4C/ })).not.toBeInTheDocument();
  });

  it('T-UI-57 checks again after each saved change', async () => {
    dayAnswer('4A', '4B');
    const requests = conditionsAnswer([rain], [dark, rain]);
    renderApp(PAGE);
    expect(await screen.findByText('1 problem found')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Move shot 4B up' }));
    expect(screen.getByText('Checking …')).toBeInTheDocument();
    expect(await screen.findByText('2 problems found')).toBeInTheDocument();
    expect(requests()).toBe(2);
    expect(screen.getByRole('button', { name: 'Conditions (2)' })).toBeInTheDocument();
  });

  it('T-UI-58 checks again after the times of the day have changed', async () => {
    dayAnswer('4A');
    conditionsAnswer([rain], []);
    renderApp(PAGE);
    await screen.findByText('1 problem found');
    await userEvent.click(screen.getByRole('button', { name: 'Edit day' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('All clear')).toBeInTheDocument();
  });

  it('T-UI-59 does not show an old result when a new check fails', async () => {
    dayAnswer('4A', '4B');
    conditionsAnswer([rain]);
    renderApp(PAGE);
    await screen.findByRole('button', { name: 'Shot 4A: Rain risk' });
    api.use(
      http.get('/api/days/:id/conditions', () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'Broken.' } }, { status: 400 }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Move shot 4B up' }));
    const conditions = await panel();
    expect(await conditions.findByRole('alert')).toHaveTextContent(
      'Light and weather could not be checked',
    );
    expect(screen.queryByRole('button', { name: 'Shot 4A: Rain risk' })).not.toBeInTheDocument();
    conditionsAnswer([]);
    await userEvent.click(conditions.getByRole('button', { name: 'Try again' }));
    expect(await conditions.findByText('All clear')).toBeInTheDocument();
  });

  it.each([
    ['nothing was found', ['4A'], [], 'All clear'],
    ['only good news', ['4A'], [golden], 'All clear'],
    ['the forecast is missing', ['4A'], [later], 'No problems found so far'],
    ['no shots', [], [], 'Add shots to check them.'],
  ])('T-UI-60 sums up when %s', async (_when, codes, findings, summary) => {
    dayAnswer(...codes);
    conditionsAnswer(findings);
    renderApp(PAGE);
    expect(await screen.findByText(summary)).toBeInTheDocument();
  });

  it('T-UI-61 has a view of its own on phones', async () => {
    dayAnswer('4A');
    renderApp(PAGE);
    const tab = await screen.findByRole('button', { name: 'Conditions' });
    await userEvent.click(tab);
    expect(tab).toHaveAttribute('aria-pressed', 'true');
    const section = screen.getByRole('heading', { name: 'Conditions' }).closest('section');
    expect(section).not.toHaveClass('max-md:hidden');
    expect(screen.getByRole('heading', { name: 'Schedule' }).closest('section')).toHaveClass(
      'max-md:hidden',
    );
  });

  it('T-UI-66 folds all but the worst finding on tablets', async () => {
    dayAnswer('4A', '4B');
    conditionsAnswer([rain, dark]);
    renderApp(PAGE);
    const conditions = await panel();
    const second = (await conditions.findByText(rain.message)).closest('li');
    expect(conditions.getByText(dark.message).closest('li')).not.toHaveClass('md:max-lg:hidden');
    expect(second).toHaveClass('md:max-lg:hidden');
    await userEvent.click(conditions.getByRole('button', { name: 'Show all conditions' }));
    expect(second).not.toHaveClass('md:max-lg:hidden');
    expect(conditions.getByRole('button', { name: 'Show less' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('T-UI-62 names why there is no forecast', () => {
    const name = (status: DayConditions['forecast']['status']) =>
      nameOf(later, { ...calm, forecast: { ...calm.forecast, status } });
    expect(name('not_yet_available')).toBe('Forecast later');
    expect(name('unavailable')).toBe('No forecast');
    expect(name('stale')).toBe('Old forecast');
    expect(name('fresh')).toBe('Forecast gaps');
  });
});

describe('check in the list of shoot days', () => {
  const day = async () => (await screen.findByRole('link', { name: 'Sun 13 Dec' })).closest('li');

  it.each([
    ['the worst finding', [golden, rain, dark], 'No daylight'],
    ['a missing forecast', [later], 'Forecast gaps'],
    ['good news as all clear', [golden], 'All clear'],
  ])('T-UI-63 shows %s', async (_what, findings, chip) => {
    dayAnswer('4A');
    conditionsAnswer(findings);
    renderApp(LIST);
    await waitFor(async () => expect(await day()).toHaveTextContent(`1 shot${chip}`));
  });

  it('T-UI-64 says when a day could not be checked', async () => {
    dayAnswer('4A');
    api.use(
      http.get('/api/days/:id/conditions', () =>
        HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Gone.' } }, { status: 404 }),
      ),
    );
    renderApp(LIST);
    expect(await screen.findByText('Not checked')).toBeInTheDocument();
  });

  it('T-UI-67 checks again after a shot was changed', async () => {
    dayAnswer('4A');
    scenesAnswer(riverside);
    conditionsAnswer([rain], [dark]);
    renderApp(LIST);
    expect(await screen.findByText('Rain risk')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Scenes and shots' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Delete shot 4B' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete shot' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('link', { name: 'Shoot days' }));
    expect(await screen.findByText('No daylight')).toBeInTheDocument();
  });

  it('T-UI-65 does not check a day without shots', async () => {
    dayAnswer();
    const requests = conditionsAnswer([]);
    renderApp(LIST);
    expect(await day()).toHaveTextContent(/0 shots$/);
    await new Promise((done) => setTimeout(done, 50));
    expect(requests()).toBe(0);
  });
});

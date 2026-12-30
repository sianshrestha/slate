import type { DayConditions, Warning } from '@slate/shared';
import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { placeOn, shownPeriod } from '../src/features/conditions/band';
import { calm, conditionsAnswer } from './helpers/conditions';
import { dayAnswer, idOf, sunday } from './helpers/days';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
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

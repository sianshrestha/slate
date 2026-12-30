import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextSceneNumber, nextShotCode } from '../src/features/scenes/vocabulary';
import { api } from './helpers/api';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { riverside, scenesAnswer } from './helpers/scenes';
import { loggedInAs, mira } from './helpers/session';

const PAGE = `/projects/${deutz.id}`;
const [shotA, shotB] = riverside.shots;

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));
const fill = async (label: string, text: string) => {
  await userEvent.clear(screen.getByLabelText(label));
  await userEvent.type(screen.getByLabelText(label), text);
};
const conflict = (message: string) => () =>
  HttpResponse.json({ error: { code: 'CONFLICT', message } }, { status: 409 });

beforeEach(() => {
  loggedInAs(mira);
  projectsAnswer(deutz);
});

describe('list of scenes', () => {
  it('T-UI-21 shows the scenes with their shots', async () => {
    scenesAnswer(riverside);
    renderApp(PAGE);
    const heading = await screen.findByRole('heading', { level: 3 });
    expect(heading).toHaveTextContent('Scene 4EXTDAYRheinboulevard2 shots · 45 min');
    const table = screen.getByRole('table', { name: 'Shots of scene 4' });
    const rows = within(table).getAllByRole('row').slice(1);
    const cells = rows.map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(0, 6)
        .map((cell) => cell.textContent),
    );
    expect(cells).toEqual([
      ['WS', '24 mm', 'Static', '30 min', 'Sun 13 Dec', 'Done'],
      ['Insert', '–', 'Handheld', '15 min', '–', 'Planned'],
    ]);
    expect(within(table).getByRole('rowheader', { name: /4A.*has notes/ })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: '4B' })).toBeInTheDocument();
  });

  it('folds and unfolds a scene', async () => {
    scenesAnswer(riverside);
    renderApp(PAGE);
    const toggle = await screen.findByRole('button', { name: /^Scene 4/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await userEvent.click(toggle);
    expect(screen.getByRole('table')).toBeVisible();
  });

  it('keeps the project on the page if the scenes cannot be loaded', async () => {
    api.use(http.get('/api/projects/:id/scenes', conflict('Try later.')));
    renderApp(PAGE);
    expect(await screen.findByRole('alert')).toHaveTextContent('Scenes could not be loaded');
    expect(screen.getByRole('heading', { level: 1, name: deutz.title })).toBeVisible();
    scenesAnswer(riverside);
    await click('Try again');
    expect(await screen.findByRole('table')).toBeVisible();
  });
});

describe('scenes', () => {
  it('T-UI-22 adds the first scene', async () => {
    const calls = scenesAnswer();
    renderApp(PAGE);
    await screen.findByText('No scenes yet');
    await click('Add scene');
    const dialog = screen.getByRole('dialog', { name: 'New scene' });
    expect(screen.getByLabelText('Number')).toHaveValue('1');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Add scene' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Location')).toHaveAccessibleDescription('Enter a location.'),
    );
    await fill('Number', '4a');
    await userEvent.selectOptions(screen.getByLabelText('INT/EXT'), 'EXT');
    await userEvent.selectOptions(screen.getByLabelText('Time of day'), 'Dusk');
    await fill('Location', 'Bridge{Enter}');

    expect(await screen.findByRole('button', { name: /^Scene 4A/ })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls).toEqual([
      [
        `POST /projects/${deutz.id}/scenes`,
        {
          number: '4A',
          setting: 'EXT',
          timeOfDay: 'DUSK',
          locationName: 'Bridge',
          synopsis: null,
        },
      ],
    ]);
    // The button of the empty page is gone, so the focus needs a new place.
    expect(screen.getByRole('heading', { name: 'Scenes and shots' })).toHaveFocus();
  });

  it('T-UI-23 says beside the number that it is taken', async () => {
    scenesAnswer(riverside);
    const message = 'Scene 4 already exists in this project.';
    api.use(http.post('/api/projects/:id/scenes', conflict(message)));
    renderApp(PAGE);
    await click('Add scene');
    await fill('Number', '4');
    await fill('Location', 'Bridge{Enter}');
    const number = screen.getByLabelText('Number');
    await waitFor(() => expect(number).toHaveAccessibleDescription(message));
    expect(number).toHaveFocus();
  });

  it('T-UI-24 changes a scene', async () => {
    const calls = scenesAnswer(riverside);
    renderApp(PAGE);
    await click('Edit scene 4');
    expect(screen.getByLabelText('Synopsis (optional)')).toHaveValue(riverside.synopsis);
    await userEvent.selectOptions(screen.getByLabelText('Time of day'), 'Night');
    await click('Save changes');
    expect(await screen.findByRole('button', { name: /^Scene 4.*NIGHT/ })).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toBe(`PATCH /scenes/${riverside.id}`);
    expect(calls[0]?.[1]).toMatchObject({ number: '4', timeOfDay: 'NIGHT' });
  });

  it('T-UI-25 deletes a scene only after a confirmation', async () => {
    const calls = scenesAnswer(riverside);
    renderApp(PAGE);
    await click('Delete scene 4');
    expect(screen.getByRole('dialog')).toHaveTextContent('This also deletes its 2 shots');
    await click('Cancel');
    expect(calls).toEqual([]);
    expect(screen.getByRole('button', { name: 'Delete scene 4' })).toHaveFocus();

    await click('Delete scene 4');
    await click('Delete scene');
    expect(await screen.findByText('No scenes yet')).toBeVisible();
    expect(calls).toEqual([[`DELETE /scenes/${riverside.id}`, undefined]]);
  });
});

describe('shots', () => {
  it('T-UI-26 adds several shots in a row', async () => {
    const calls = scenesAnswer(riverside);
    renderApp(PAGE);
    await click('Add shot to scene 4');
    const code = screen.getByLabelText('Code');
    expect(code).toHaveValue('4C');
    await userEvent.selectOptions(screen.getByLabelText('Size'), 'CU');
    await fill('Lens in mm (optional)', '85');
    await fill('Minutes, with setup', '20');
    await fill('Notes (optional)', 'Only once');
    await click('Add and next');

    // The focus moves last, after the form is filled in again.
    await waitFor(() => expect(code).toHaveFocus());
    expect(code).toHaveValue('4D');
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('Added: 4C');
    expect(screen.getByLabelText('Notes (optional)')).toHaveValue('');
    await click('Add shot');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('rowheader', { name: '4D' })).toBeInTheDocument();
    const same = { size: 'CU', lensMm: 85, movement: 'STATIC', estMinutes: 20, status: 'PLANNED' };
    expect(calls).toEqual([
      [`POST /scenes/${riverside.id}/shots`, { ...same, code: '4C', notes: 'Only once' }],
      [`POST /scenes/${riverside.id}/shots`, { ...same, code: '4D', notes: null }],
    ]);
  });

  it.each([
    ['', 'Enter 1 to 480 minutes.'],
    ['soon', 'Enter 1 to 480 minutes.'],
    ['2.5', 'Enter 1 to 480 minutes.'],
    ['481', 'Enter 1 to 480 minutes.'],
  ])('T-UI-27 refuses "%s" as a duration', async (typed, message) => {
    const calls = scenesAnswer(riverside);
    renderApp(PAGE);
    await click('Add shot to scene 4');
    const minutes = screen.getByLabelText('Minutes, with setup');
    if (typed !== '') await userEvent.type(minutes, typed);
    await click('Add shot');
    await waitFor(() => expect(minutes).toHaveAccessibleDescription(message));
    expect(calls).toEqual([]);
  });

  it('T-UI-28 changes a shot and can remove its lens', async () => {
    const calls = scenesAnswer(riverside);
    renderApp(PAGE);
    await click('Edit shot 4A');
    expect(screen.getByLabelText('Lens in mm (optional)')).toHaveValue('24');
    expect(screen.getByLabelText('Minutes, with setup')).toHaveValue('30');
    await userEvent.clear(screen.getByLabelText('Lens in mm (optional)'));
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'Cut');
    await click('Save changes');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Cut')).toBeVisible();
    expect(calls).toEqual([
      [
        `PATCH /shots/${shotA?.id}`,
        {
          code: '4A',
          size: 'WS',
          lensMm: null,
          movement: 'STATIC',
          estMinutes: 30,
          notes: 'Skyline in the back',
          status: 'CUT',
        },
      ],
    ]);
  });

  it('says beside the code that it is taken and keeps the entries', async () => {
    scenesAnswer(riverside);
    const message = 'Shot 4A already exists in this scene.';
    api.use(http.post('/api/scenes/:id/shots', conflict(message)));
    renderApp(PAGE);
    await click('Add shot to scene 4');
    await fill('Code', '4A');
    await fill('Minutes, with setup', '20');
    await click('Add and next');
    await waitFor(() => expect(screen.getByLabelText('Code')).toHaveAccessibleDescription(message));
    expect(screen.getByLabelText('Minutes, with setup')).toHaveValue('20');
    expect(screen.queryByText(/^Added/)).not.toBeInTheDocument();
  });

  it('T-UI-29 warns that a scheduled shot leaves its day, then deletes it', async () => {
    const calls = scenesAnswer(riverside);
    renderApp(PAGE);
    await click('Delete shot 4B');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('scheduled');
    await click('Cancel');
    await click('Delete shot 4A');
    expect(screen.getByRole('dialog')).toHaveTextContent('It is scheduled on Sun 13 Dec');
    await click('Delete shot');
    await waitFor(() =>
      expect(screen.queryByRole('rowheader', { name: /4A/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('rowheader', { name: shotB?.code ?? '' })).toBeInTheDocument();
    expect(calls).toEqual([[`DELETE /shots/${shotA?.id}`, undefined]]);
  });

  it('updates the number of shots on the card of the project', async () => {
    scenesAnswer(riverside);
    renderApp('/projects');
    await userEvent.click(await screen.findByRole('link', { name: deutz.title }));
    await click('Delete shot 4B');
    projectsAnswer({ ...deutz, shotCount: 10 });
    scenesAnswer(riverside);
    await click('Delete shot');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('link', { name: 'All projects' }));
    expect(await screen.findByText(/^10 shots/)).toBeVisible();
  });
});

describe('suggestions', () => {
  it.each([
    [[], '1'],
    [['1', '2', '10A'], '11'],
    [['X'], '1'],
  ])('after the scenes %j comes %s', (numbers, next) => {
    expect(nextSceneNumber(numbers)).toBe(next);
  });

  it.each([
    ['4', [], '4A'],
    ['4', ['4A', '4C'], '4D'],
    ['4', ['4H'], '4J'],
    ['4', ['4Z'], ''],
    ['4A', [], ''],
  ])('in scene %s with the shots %j comes "%s"', (scene, codes, next) => {
    expect(nextShotCode(scene, codes)).toBe(next);
  });
});

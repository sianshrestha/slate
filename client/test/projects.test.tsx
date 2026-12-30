import type { ProjectSummary } from '@slate/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { countOf, formatDay } from '../src/lib/format';
import { api } from './helpers/api';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira } from './helpers/session';

const pilot: ProjectSummary = {
  ...deutz,
  id: 'a3e0b0c4-6a55-4a53-9c0a-5b0f0c7e2d10',
  title: 'Pilot',
  logline: null,
  shotCount: 1,
  nextShootDate: null,
};

const serverError = () => new HttpResponse(null, { status: 500 });

beforeEach(() => {
  loggedInAs(mira);
});

describe('list of projects', () => {
  it('shows that it is loading, then the projects', async () => {
    projectsAnswer(deutz, pilot);
    renderApp('/projects');
    expect(await screen.findByText('Loading projects')).toBeInTheDocument();
    const [first, second] = await screen.findAllByRole('listitem');
    expect(first).toHaveTextContent('11 shots · Next shoot Sun 13 Dec');
    expect(second).toHaveTextContent(/1 shot$/);
    expect(screen.queryByText('Loading projects')).not.toBeInTheDocument();
  });

  it('T-UI-07 shows a refusal at once and loads after a retry', async () => {
    let calls = 0;
    api.use(
      http.get('/api/projects', () => {
        calls += 1;
        return HttpResponse.json(
          { error: { code: 'RATE_LIMITED', message: 'Too many attempts.' } },
          { status: 429 },
        );
      }),
    );
    renderApp('/projects');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Projects could not be loaded');
    expect(alert).toHaveTextContent('Too many attempts.');
    expect(calls).toBe(1);

    projectsAnswer(deutz);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(deutz.title)).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('T-UI-08 asks once more by itself after a server error', async () => {
    let calls = 0;
    api.use(
      http.get('/api/projects', () => {
        calls += 1;
        return calls === 1 ? serverError() : HttpResponse.json([deutz]);
      }),
    );
    renderApp('/projects');
    expect(await screen.findByText(deutz.title)).toBeVisible();
    expect(calls).toBe(2);
  });
});

describe('creating a project', () => {
  it('T-UI-17 creates the first project and opens it', async () => {
    projectsAnswer();
    let sent: unknown;
    api.use(
      http.post('/api/projects', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(pilot, { status: 201 });
      }),
    );
    const router = renderApp('/projects');
    await screen.findByText('No projects yet');
    await userEvent.click(screen.getByRole('button', { name: 'New project' }));
    const dialog = screen.getByRole('dialog', { name: 'New project' });

    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }));
    const title = within(dialog).getByLabelText('Title');
    await waitFor(() => expect(title).toHaveAccessibleDescription('Enter a title.'));

    await userEvent.type(title, '  Pilot ');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { level: 1, name: 'Pilot' })).toBeVisible();
    expect(router.state.location.pathname).toBe(`/projects/${pilot.id}`);
    expect(sent).toEqual({ title: 'Pilot', logline: null });
  });

  it('keeps the entries if saving fails', async () => {
    projectsAnswer(deutz);
    api.use(http.post('/api/projects', serverError));
    renderApp('/projects');
    await userEvent.click(await screen.findByRole('button', { name: 'New project' }));
    await userEvent.type(screen.getByLabelText('Title'), 'Pilot{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
    expect(screen.getByLabelText('Title')).toHaveValue('Pilot');
  });
});

describe('page of a project', () => {
  it('T-UI-18 changes title and logline', async () => {
    projectsAnswer(deutz);
    api.use(
      http.patch('/api/projects/:id', async ({ request }) => {
        const changes = (await request.json()) as Partial<ProjectSummary>;
        const changed = { ...deutz, ...changes };
        projectsAnswer(changed);
        return HttpResponse.json(changed);
      }),
    );
    // Start at the list, so that it is in the cache with the old title.
    renderApp('/projects');
    await userEvent.click(await screen.findByRole('link', { name: deutz.title }));
    await userEvent.click(await screen.findByRole('button', { name: 'Edit project' }));
    const title = screen.getByLabelText('Title');
    expect(title).toHaveValue(deutz.title);
    await userEvent.clear(title);
    await userEvent.type(title, 'Night Train');
    await userEvent.clear(screen.getByLabelText('Logline (optional)'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Night Train' })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(deutz.logline ?? '')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'All projects' }));
    expect(await screen.findByRole('link', { name: 'Night Train' })).toBeVisible();
  });

  it('T-UI-19 deletes only after a confirmation', async () => {
    projectsAnswer(deutz, pilot);
    let deleted = 0;
    api.use(
      http.delete('/api/projects/:id', () => {
        deleted += 1;
        projectsAnswer(pilot);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = renderApp(`/projects/${deutz.id}`);
    const open = async () =>
      userEvent.click(await screen.findByRole('button', { name: 'Delete project' }));

    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deleted).toBe(0);

    await open();
    const dialog = screen.getByRole('dialog', { name: `Delete “${deutz.title}”?` });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete project' }));
    expect(await screen.findByRole('link', { name: 'Pilot' })).toBeVisible();
    expect(screen.queryByText(deutz.title)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/projects');
    expect(deleted).toBe(1);
  });

  it('stays open and says why if deleting fails', async () => {
    projectsAnswer(deutz);
    api.use(http.delete('/api/projects/:id', serverError));
    renderApp(`/projects/${deutz.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete project' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete project' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Something went wrong.');
  });

  it('T-UI-20 says so if the project does not exist', async () => {
    projectsAnswer(deutz);
    renderApp(`/projects/${pilot.id}`);
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible();
  });
});

describe('texts', () => {
  it.each([
    ['2026-12-13', 'Sun 13 Dec'],
    ['2027-01-01', 'Fri 1 Jan'],
  ])('writes %s as %s', (date, text) => {
    expect(formatDay(date)).toBe(text);
  });

  it('uses the plural except for one', () => {
    expect([0, 1, 2].map((count) => countOf(count, 'shot'))).toEqual([
      '0 shots',
      '1 shot',
      '2 shots',
    ]);
  });
});

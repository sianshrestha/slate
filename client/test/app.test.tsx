import type { ProjectSummary } from '@slate/shared';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { api } from './helpers/api';
import { renderApp } from './helpers/renderApp';

const project: ProjectSummary = {
  id: '6f1c1c52-6c1c-4c5e-9d55-0a4f3f0f8a11',
  title: 'Last Train to Deutz',
  logline: 'Two strangers miss the same train.',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  shotCount: 11,
  nextShootDate: '2026-12-13',
};

// Lets the API answer the project list.
function projectsAnswer(...projects: ProjectSummary[]) {
  api.use(http.get('/api/projects', () => HttpResponse.json(projects)));
}

describe('app shell', () => {
  it('T-UI-05 opens the projects at the start address', async () => {
    projectsAnswer(project);
    const router = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/projects');
    expect(document.title).toBe('Projects · Slate');
  });

  it('marks the current page in the navigation', () => {
    projectsAnswer();
    renderApp('/projects');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Projects' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('offers keyboard users a way past the header first', async () => {
    projectsAnswer();
    renderApp('/projects');
    await userEvent.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', `#${screen.getByRole('main').id}`);
  });

  it('T-UI-06 explains an unknown address and leads back', async () => {
    projectsAnswer(project);
    renderApp('/no-such-page');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Go to projects' }));
    expect(await screen.findByText(project.title)).toBeVisible();
  });
});

describe('projects page', () => {
  it('shows that it is loading, then the projects', async () => {
    projectsAnswer(project, { ...project, id: crypto.randomUUID(), title: 'Pilot', logline: null });
    renderApp('/projects');
    expect(screen.getByRole('status')).toHaveTextContent('Loading projects');
    expect(await screen.findAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Two strangers miss the same train.')).toBeVisible();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says what to do when there are none', async () => {
    projectsAnswer();
    renderApp('/projects');
    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeVisible();
  });

  it('T-UI-07 shows a refusal at once and loads after a retry', async () => {
    let calls = 0;
    api.use(
      http.get('/api/projects', () => {
        calls += 1;
        return HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Please log in.' } },
          { status: 401 },
        );
      }),
    );
    renderApp('/projects');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Projects could not be loaded');
    expect(alert).toHaveTextContent('Please log in.');
    expect(calls).toBe(1);

    projectsAnswer(project);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(project.title)).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('T-UI-08 asks once more by itself after a server error', async () => {
    let calls = 0;
    api.use(
      http.get('/api/projects', () => {
        calls += 1;
        return calls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([project]);
      }),
    );
    renderApp('/projects');
    expect(await screen.findByText(project.title)).toBeVisible();
    expect(calls).toBe(2);
  });
});

import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { deutz, projectsAnswer } from './helpers/projects';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira } from './helpers/session';

beforeEach(() => {
  loggedInAs(mira);
});

describe('app shell', () => {
  it('T-UI-05 opens the projects at the start address', async () => {
    projectsAnswer(deutz);
    const router = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/projects');
    expect(document.title).toBe('Projects · Slate');
  });

  it('marks the current page in the navigation', async () => {
    projectsAnswer();
    renderApp('/projects');
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Projects' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('offers keyboard users a way past the header first', async () => {
    projectsAnswer();
    renderApp('/projects');
    await screen.findByText('No projects yet');
    await userEvent.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', `#${screen.getByRole('main').id}`);
  });

  it('T-UI-06 explains an unknown address and leads back', async () => {
    projectsAnswer(deutz);
    renderApp('/no-such-page');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Go to projects' }));
    expect(await screen.findByText(deutz.title)).toBeVisible();
  });
});

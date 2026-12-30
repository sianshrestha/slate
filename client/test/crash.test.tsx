import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderApp } from './helpers/renderApp';
import { loggedInAs, mira } from './helpers/session';

const crash = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('internal detail');
  }),
);
vi.mock('../src/features/projects/ProjectsPage', () => ({ ProjectsPage: crash }));

it('T-UI-09 shows a page with a way out if the app crashes', async () => {
  // React reports the crash to the console as well; keep the test output readable.
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  loggedInAs(mira);
  renderApp('/projects');
  expect(await screen.findByRole('heading', { name: 'Slate stopped working' })).toBeVisible();
  expect(crash).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeVisible();
  expect(screen.queryByText(/internal detail/)).not.toBeInTheDocument();
  log.mockRestore();
});

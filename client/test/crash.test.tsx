import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { expect, it, vi } from 'vitest';
import { routes } from '../src/app/routes';

vi.mock('../src/features/projects/ProjectsPage', () => ({
  ProjectsPage: () => {
    throw new Error('internal detail');
  },
}));

it('T-UI-09 shows a page with a way out if the app crashes', async () => {
  // React reports the crash to the console as well; keep the test output readable.
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/projects'] })} />);
  expect(await screen.findByRole('heading', { name: 'Slate stopped working' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeVisible();
  expect(screen.queryByText(/internal detail/)).not.toBeInTheDocument();
  log.mockRestore();
});

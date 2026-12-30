/** Projects as the API returns them. */
import type { ProjectSummary } from '@slate/shared';
import { http, HttpResponse } from 'msw';
import { api } from './api';

export const deutz: ProjectSummary = {
  id: '6f1c1c52-6c1c-4c5e-9d55-0a4f3f0f8a11',
  title: 'Last Train to Deutz',
  logline: 'Two strangers miss the same train.',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  shotCount: 11,
  nextShootDate: '2026-12-13',
};

/**
 * Lets the API answer the project list and each of its projects, which have no scenes yet.
 *
 * @param projects - The projects.
 */
export function projectsAnswer(...projects: ProjectSummary[]): void {
  api.use(
    http.get('/api/projects', () => HttpResponse.json(projects)),
    http.get('/api/projects/:id/scenes', () => HttpResponse.json([])),
    http.get('/api/projects/:id', ({ params }) => {
      const found = projects.find((project) => project.id === params.id);
      return found
        ? HttpResponse.json(found)
        : HttpResponse.json(
            { error: { code: 'NOT_FOUND', message: 'Project not found.' } },
            { status: 404 },
          );
    }),
  );
}

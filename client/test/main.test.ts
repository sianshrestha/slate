import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { api } from './helpers/api';

it('T-UI-10 starts without compiling code, which the security policy forbids', async () => {
  api.use(http.get('/api/projects', () => HttpResponse.json([])));
  document.body.innerHTML = '<div id="root"></div>';
  const compile = vi.fn();
  vi.stubGlobal('Function', compile);
  try {
    await import('../src/main');
    expect(await screen.findByText('No projects yet')).toBeVisible();
    expect(compile).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

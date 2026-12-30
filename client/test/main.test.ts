import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { loggedInAs } from './helpers/session';

it('T-UI-10 starts without compiling code, which the security policy forbids', async () => {
  loggedInAs(null);
  document.body.innerHTML = '<div id="root"></div>';
  const compile = vi.fn();
  vi.stubGlobal('Function', compile);
  try {
    await import('../src/main');
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible();
    expect(compile).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

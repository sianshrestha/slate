/**
 * Runs before every client test file: DOM matchers, clean-up, and an API that answers nothing
 * unless the test says so.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { api } from './helpers/api';

// How long `findBy...` waits; the default of 1 s fails on a busy machine.
configure({ asyncUtilTimeout: 10_000 });

beforeAll(() => {
  // jsdom has no layout, so it cannot scroll.
  vi.stubGlobal('scrollTo', () => undefined);
  api.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  cleanup();
  api.resetHandlers();
});

afterAll(() => {
  api.close();
});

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
  Element.prototype.scrollIntoView = () => undefined;
  // It cannot open dialogs either. This stand-in covers opening and closing; that the focus stays
  // inside and Escape closes is the browser's work.
  let opener: Element | null = null;
  HTMLDialogElement.prototype.showModal = function () {
    opener = document.activeElement;
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    queueMicrotask(() => this.dispatchEvent(new Event('close')));
  };
  api.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  cleanup();
  api.resetHandlers();
});

afterAll(() => {
  api.close();
});

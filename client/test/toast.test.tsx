import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { showToast, Toaster } from '../src/components/ui/toast';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it('T-UI-48 hides a message after a while, but not an error', () => {
  render(<Toaster />);
  const show = (message: string, failed: boolean) => {
    act(() => {
      showToast(message, { failed });
    });
    expect(screen.getByRole('status')).toHaveTextContent(message);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
  };
  show('4A added', false);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  show('Could not be saved', true);
  expect(screen.getByRole('status')).toHaveTextContent('Could not be saved');
});

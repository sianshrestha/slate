/**
 * Short messages about something that has just happened, at the bottom of the screen.
 *
 * @packageDocumentation
 */
import { CircleCheck, OctagonX, X } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { cn } from '../../lib/cn';
import { Button } from './button';

/** How long a message stays that needs no action. Errors stay until they are closed. */
const VISIBLE_MS = 5000;

/** A message. */
interface Toast {
  /** The text. */
  message: string;
  /** Whether something failed. */
  failed: boolean;
}

let current: Toast | null = null;
const listeners = new Set<() => void>();

/**
 * Replaces the message on the screen.
 *
 * @param toast - The new message, or `null` for none.
 */
function set(toast: Toast | null) {
  current = toast;
  for (const listener of listeners) listener();
}

/**
 * Shows a message. It replaces the previous one, because the latest is the one that matters.
 *
 * @param message - The text.
 * @param options - Kind of message.
 * @param options.failed - Whether something failed; the message then stays until it is closed.
 */
export function showToast(message: string, options: { failed?: boolean } = {}): void {
  set({ message, failed: options.failed ?? false });
}

/**
 * Listens for new messages.
 *
 * @param listener - Called after each change.
 * @returns A function that stops listening.
 */
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The place where messages appear. It is always there, because screen readers only announce changes
 * inside an element they already know.
 *
 * @returns The place, with the message if there is one.
 */
export function Toaster() {
  const toast = useSyncExternalStore(subscribe, () => current);

  useEffect(() => {
    if (toast === null || toast.failed) return;
    const timer = setTimeout(() => {
      set(null);
    }, VISIBLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast]);

  useEffect(
    () => () => {
      set(null);
    },
    [],
  );

  const Icon = toast?.failed ? OctagonX : CircleCheck;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex justify-center print:hidden"
    >
      {toast && (
        <div
          className={cn(
            'pointer-events-auto flex max-w-md items-center gap-3 rounded-md border bg-surface py-1 pr-1 pl-4 shadow-dialog',
            toast.failed && 'border-danger',
          )}
        >
          <Icon
            aria-hidden="true"
            strokeWidth={1.75}
            className={cn('size-5 shrink-0', toast.failed ? 'text-danger' : 'text-success')}
          />
          <p className="py-2">{toast.message}</p>
          <Button
            variant="ghost"
            shape="icon"
            aria-label="Close message"
            onClick={() => {
              set(null);
            }}
          >
            <X aria-hidden="true" strokeWidth={1.75} className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

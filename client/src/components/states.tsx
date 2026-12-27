/**
 * What a page shows while it has no data: loading, empty and failed.
 *
 * @packageDocumentation
 */
import { OctagonX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './ui/button';

/** Properties of {@link LoadingState}. */
export interface LoadingStateProps {
  /** What is loading, for screen readers, e.g. "Loading projects". */
  label: string;
}

/**
 * Placeholder rows while data is loading.
 *
 * @param props - Label.
 * @returns Three empty rows.
 */
export function LoadingState(props: LoadingStateProps) {
  return (
    <div role="status" className="grid gap-3">
      <span className="sr-only">{props.label}</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="h-18 rounded-md border bg-surface-sunken" />
      ))}
    </div>
  );
}

/** Properties of {@link EmptyState}. */
export interface EmptyStateProps {
  /** What is missing. */
  title: string;
  /** What to do about it. */
  children: ReactNode;
}

/**
 * Shown when there is nothing yet.
 *
 * @param props - Title and advice.
 * @returns A bordered panel.
 */
export function EmptyState(props: EmptyStateProps) {
  return (
    <div className="grid justify-items-center gap-1 rounded-md border bg-surface px-4 py-12 text-center">
      <h2 className="text-h3">{props.title}</h2>
      <div className="text-text-secondary">{props.children}</div>
    </div>
  );
}

/** Properties of {@link ErrorState}. */
export interface ErrorStateProps {
  /** What failed, e.g. "Projects could not be loaded". */
  title: string;
  /** Why. */
  message: string;
  /** Tries again. */
  onRetry: () => void;
}

/**
 * Shown when loading failed.
 *
 * @param props - Title, reason and what to do on a retry.
 * @returns A panel with a button to try again.
 */
export function ErrorState(props: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="grid justify-items-start gap-4 rounded-md border border-danger bg-danger-soft p-4"
    >
      <div className="flex gap-3">
        <OctagonX
          aria-hidden="true"
          strokeWidth={1.75}
          className="mt-0.5 size-5 shrink-0 text-danger"
        />
        <div>
          <h2 className="text-h3 text-danger">{props.title}</h2>
          <p>{props.message}</p>
        </div>
      </div>
      <Button onClick={props.onRetry}>Try again</Button>
    </div>
  );
}

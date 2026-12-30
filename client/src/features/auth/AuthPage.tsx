/**
 * Frame of the login and registration pages.
 *
 * @packageDocumentation
 */
import type { ReactNode } from 'react';
import { Logo } from '../../components/Logo';

/** Properties of {@link AuthPage}. */
export interface AuthPageProps {
  /** Heading and name of the browser tab. */
  title: string;
  /** The form. */
  children: ReactNode;
  /** Link to the other page. */
  footer: ReactNode;
}

/**
 * Logo, a card with the form, and a link below.
 *
 * @param props - Title, form and link.
 * @returns The page.
 */
export function AuthPage(props: AuthPageProps) {
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 py-12 md:py-24">
      <title>{`${props.title} · Slate`}</title>
      <Logo variant="full" className="mx-auto h-9" />
      <div className="rounded-md border bg-surface p-4 shadow-card md:p-6">
        <h1 className="mb-4 text-h1-compact">{props.title}</h1>
        {props.children}
      </div>
      <p className="text-center text-text-secondary">{props.footer}</p>
    </main>
  );
}

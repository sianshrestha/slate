/**
 * Offer to look around with the demo account.
 *
 * @packageDocumentation
 */
import { DEMO_LOGIN, type LoginInput } from '@slate/shared';
import { Button } from '../../components/ui/button';

/** Properties of {@link DemoHint}. */
export interface DemoHintProps {
  /** A login is running. */
  pending: boolean;
  /** Logs in with the demo account. */
  onUse: (demo: LoginInput) => void;
}

/**
 * Shows the demo login, and a button that uses it. Only part of the development server and of
 * builds with `VITE_DEMO_LOGIN=true`, such as the Docker image, where the account exists.
 *
 * @param props - State and action of the login form.
 * @returns The hint, or nothing in other builds.
 */
export function DemoHint(props: DemoHintProps) {
  if (!import.meta.env.DEV && import.meta.env.VITE_DEMO_LOGIN !== 'true') return null;
  return (
    <section aria-labelledby="demo-heading" className="mt-6 grid gap-3 border-t pt-4">
      <div className="grid gap-1">
        <h2 id="demo-heading" className="text-h3">
          Just looking?
        </h2>
        <p className="text-text-secondary">
          The demo account has a film with a planned shoot day:{' '}
          <span className="font-mono whitespace-nowrap text-text">{DEMO_LOGIN.email}</span>,
          password{' '}
          <span className="font-mono whitespace-nowrap text-text">{DEMO_LOGIN.password}</span>
        </p>
      </div>
      <Button pending={props.pending} onClick={() => props.onUse(DEMO_LOGIN)}>
        Log in to the demo
      </Button>
    </section>
  );
}

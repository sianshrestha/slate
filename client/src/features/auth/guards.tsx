/**
 * Decide by login which pages can be opened. They only choose the page: the API checks every
 * request itself.
 *
 * @packageDocumentation
 */
import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState, LoadingState } from '../../components/states';
import { useSession } from '../../lib/session';

/** What the login page is told by the page that sent the user there. */
interface LoginState {
  /** Address to return to. */
  from?: string;
}

/**
 * Lets logged-in users through and sends everyone else to the login page.
 *
 * @returns The page, or a redirect.
 */
export function RequireLogin() {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (session.data) return <Outlet />;
  if (session.data === null) {
    const state: LoginState = { from: pathname + search };
    return <Navigate to="/login" replace state={state} />;
  }
  return (
    <main className="mx-auto max-w-page px-4 py-12 md:px-6 lg:px-8">
      {session.isError ? (
        <ErrorState
          title="Slate could not be opened"
          message={session.error.message}
          onRetry={() => void session.refetch()}
        />
      ) : (
        <LoadingState label="Opening Slate" />
      )}
    </main>
  );
}

/**
 * Shows login and registration, and sends users who are logged in back to where they came from.
 *
 * @returns The page, or a redirect.
 */
export function GuestOnly() {
  const session = useSession();
  const state = useLocation().state as LoginState | null;
  if (session.data) return <Navigate to={state?.from ?? '/projects'} replace />;
  return <Outlet />;
}

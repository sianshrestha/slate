/**
 * Pages for addresses that do not exist and for unexpected errors.
 *
 * @packageDocumentation
 */
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { Button, buttonVariants } from '../components/ui/button';

/**
 * Shown for an unknown address.
 *
 * @returns The page.
 */
export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" />
      <p className="mb-6 text-text-secondary">
        There is nothing at this address. The link may be old, or the page was deleted.
      </p>
      <Link to="/projects" className={buttonVariants({ variant: 'primary' })}>
        Go to projects
      </Link>
    </>
  );
}

/**
 * Shown instead of a blank page if the app crashes. It does not use the frame, which may be what
 * failed.
 *
 * @returns The page.
 */
export function CrashPage() {
  return (
    <main className="mx-auto max-w-page px-4 py-12 md:px-6 lg:px-8">
      <PageHeader title="Slate stopped working" />
      <p className="mb-6 text-text-secondary">
        Your saved work is safe. Reload the page to continue.
      </p>
      <Button
        variant="primary"
        onClick={() => {
          window.location.reload();
        }}
      >
        Reload page
      </Button>
    </main>
  );
}

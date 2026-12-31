/**
 * Frame around every page: header, navigation and content area.
 *
 * @packageDocumentation
 */
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';
import { Logo } from '../components/Logo';
import { Toaster } from '../components/ui/toast';
import { UserMenu } from '../features/auth/UserMenu';
import { cn } from '../lib/cn';

/**
 * The frame. The page itself appears inside `main`.
 *
 * @returns Header and content area.
 */
export function AppShell() {
  return (
    <>
      <a
        href="#content"
        className="sr-only rounded-sm print:hidden bg-surface-inverse text-text-inverse focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <header className="border-b bg-surface print:hidden">
        <div className="mx-auto flex min-h-14 max-w-page items-center gap-4 px-4 md:gap-8 md:px-6 lg:px-8">
          <Link
            to="/"
            aria-label="Slate"
            className="flex min-h-11 min-w-11 items-center rounded-sm"
          >
            <Logo variant="mark" className="h-6 md:hidden" />
            <Logo variant="full" className="hidden h-7 md:block" />
          </Link>
          <nav aria-label="Main">
            <NavLink
              to="/projects"
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center rounded-sm px-3 text-button text-text-secondary transition-colors duration-150 ease-out hover:text-text',
                  isActive && 'bg-accent-soft text-text',
                )
              }
            >
              Projects
            </NavLink>
          </nav>
          <UserMenu />
        </div>
      </header>
      <main
        id="content"
        tabIndex={-1}
        className="mx-auto max-w-page px-4 py-6 outline-none md:px-6 md:py-8 lg:px-8 print:max-w-none print:p-0"
      >
        <Outlet />
      </main>
      <Toaster />
      <ScrollRestoration />
    </>
  );
}

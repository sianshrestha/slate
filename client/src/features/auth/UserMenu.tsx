/**
 * Name of the user and the way out.
 *
 * @packageDocumentation
 */
import { LogOut } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { useSession } from '../../lib/session';
import { useLogout } from './useAuth';

/**
 * Right end of the header.
 *
 * @returns Name and logout button.
 */
export function UserMenu() {
  const session = useSession();
  const logout = useLogout();
  return (
    <div className="ml-auto flex min-w-0 items-center gap-2">
      {logout.isError && (
        <p role="alert" className="text-body-sm text-danger">
          {logout.error.message}
        </p>
      )}
      <span className="hidden truncate text-text-secondary md:block">
        {session.data?.displayName}
      </span>
      <Button
        variant="ghost"
        className="shrink-0"
        pending={logout.isPending}
        onClick={() => {
          logout.mutate();
        }}
      >
        <LogOut aria-hidden="true" strokeWidth={1.75} className="size-5" />
        Log out
      </Button>
    </div>
  );
}

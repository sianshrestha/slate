/**
 * Who is logged in, as far as the browser knows. The login itself is a cookie that scripts cannot
 * read; this is only the user's name and address for display and for choosing the page.
 *
 * @packageDocumentation
 */
import { userSchema, type User } from '@slate/shared';
import { useQuery, type QueryClient, type UseQueryResult } from '@tanstack/react-query';
import { request, RequestError } from './api';

/** Where the cache keeps the current user. */
export const SESSION_KEY = ['session'] as const;

/**
 * Loads the current user.
 *
 * @returns State and result of the query; the result is `null` if nobody is logged in.
 */
export function useSession(): UseQueryResult<User | null> {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: async ({ signal }) => {
      try {
        return await request('/auth/me', userSchema, { signal });
      } catch (error) {
        if (error instanceof RequestError && error.code === 'UNAUTHENTICATED') return null;
        throw error;
      }
    },
  });
}

/**
 * Records a login or logout. Everything else in the cache belongs to the previous user and is
 * dropped.
 *
 * @param client - The cache.
 * @param user - The new user, or `null` after a logout.
 */
export async function setSession(client: QueryClient, user: User | null): Promise<void> {
  // An older answer to "who am I" must not arrive later and undo this.
  await client.cancelQueries({ queryKey: SESSION_KEY });
  client.setQueryData(SESSION_KEY, user);
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
}

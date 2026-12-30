/**
 * Cache for data from the API.
 *
 * @packageDocumentation
 */
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { RequestError } from './api';
import { SESSION_KEY, setSession } from './session';

/**
 * Creates the cache. Each test creates its own, so no data leaks from one to the next.
 *
 * @returns The query client.
 */
export function createQueryClient(): QueryClient {
  /**
   * Notices that the login has ended, whichever call finds out first.
   *
   * @param error - The failed call.
   */
  const onError = (error: Error) => {
    const refused = error instanceof RequestError && error.code === 'UNAUTHENTICATED';
    if (refused && client.getQueryData(SESSION_KEY)) void setSession(client, null);
  };
  const client = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // Slate may run on this computer. Without internet it is still reachable, so always ask.
        networkMode: 'always',
        staleTime: 30_000,
        retry: (failures, error) => failures < 1 && mayPass(error),
      },
      mutations: { networkMode: 'always' },
    },
  });
  return client;
}

/**
 * Decides whether asking again can help. A refusal (4xx) stays a refusal.
 *
 * @param error - The failed call.
 * @returns Whether to try once more.
 */
function mayPass(error: Error): boolean {
  if (!(error instanceof RequestError)) return false;
  return error.code === 'NETWORK' || error.status >= 500;
}

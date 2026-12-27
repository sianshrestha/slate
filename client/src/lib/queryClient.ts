/**
 * Cache for data from the API.
 *
 * @packageDocumentation
 */
import { QueryClient } from '@tanstack/react-query';
import { RequestError } from './api';

/**
 * Creates the cache. Each test creates its own, so no data leaks from one to the next.
 *
 * @returns The query client.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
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

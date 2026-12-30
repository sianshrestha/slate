/** Answers of the API about the login. */
import type { User } from '@slate/shared';
import { http, HttpResponse } from 'msw';
import { api } from './api';

export const mira: User = {
  id: '0d7c9a52-3f0e-4c55-8a3e-6a1f5f0b7c21',
  email: 'mira@slate.test',
  displayName: 'Mira',
};

/**
 * Refuses a call, as every endpoint does that needs a login.
 *
 * @returns The answer.
 */
export const refused = () =>
  HttpResponse.json(
    { error: { code: 'UNAUTHENTICATED', message: 'Please log in.' } },
    { status: 401 },
  );

/**
 * Lets the API answer who is logged in.
 *
 * @param user - The user, or `null` if nobody is.
 */
export function loggedInAs(user: User | null): void {
  api.use(http.get('/api/auth/me', () => (user ? HttpResponse.json(user) : refused())));
}

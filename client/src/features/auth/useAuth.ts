/**
 * Logging in and out.
 *
 * @packageDocumentation
 */
import { userSchema, type LoginInput, type RegisterInput } from '@slate/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '../../lib/api';
import { setSession } from '../../lib/session';

/**
 * Logs in with an existing account.
 *
 * @returns The mutation.
 */
export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginInput) => request('/auth/login', userSchema, { method: 'POST', body }),
    onSuccess: (user) => setSession(client, user),
  });
}

/**
 * Creates an account and logs in.
 *
 * @returns The mutation.
 */
export function useRegister() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterInput) =>
      request('/auth/register', userSchema, { method: 'POST', body }),
    onSuccess: (user) => setSession(client, user),
  });
}

/**
 * Logs out.
 *
 * @returns The mutation.
 */
export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request('/auth/logout', z.undefined(), { method: 'POST' }),
    onSuccess: () => setSession(client, null),
  });
}

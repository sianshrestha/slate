/**
 * Helpers for tests that call the API.
 *
 * @packageDocumentation
 */
import { randomUUID } from 'node:crypto';
import { apiErrorSchema, userSchema, type ApiError } from '@slate/shared';
import type { Express } from 'express';
import request, { type Response } from 'supertest';

/** A registered user with a client that is logged in as them. */
export interface TestUser {
  /** The user's ID. */
  id: string;
  /** Supertest client that sends the user's session cookie. */
  agent: ReturnType<typeof request.agent>;
}

/**
 * Registers a new user through the API and stays logged in.
 *
 * @param app - The application.
 * @returns The user and their client.
 */
export async function registerUser(app: Express): Promise<TestUser> {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/register')
    .send({
      email: `user-${randomUUID()}@slate.test`,
      password: 'correct horse',
      displayName: 'Test User',
    })
    .expect(201);
  return { id: userSchema.parse(response.body).id, agent };
}

/**
 * Reads the error of a response, checking that the body has the API's error format.
 *
 * @param response - Supertest response.
 * @returns The error.
 */
export function apiError(response: Response): ApiError['error'] {
  return apiErrorSchema.parse(response.body).error;
}

import { apiErrorSchema, userSchema } from '@slate/shared';
import { eq } from 'drizzle-orm';
import type { Express } from 'express';
import request, { type Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sessions, users } from '../../src/db/schema.js';
import { createTestApp } from '../helpers/app.js';
import { createTestDatabase, type TestDatabase } from '../helpers/database.js';

const MIRA = { email: 'mira@slate.test', password: 'correct horse', displayName: 'Mira' };
const LOGIN = { email: MIRA.email, password: MIRA.password };

let database: TestDatabase;
let app: Express;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());

beforeEach(async () => {
  await database.db.delete(users);
  await database.db.delete(sessions);
  app = createTestApp(database); // fresh rate-limit counters
});

/**
 * Reads the session cookie a response sets.
 *
 * @param response - Supertest response.
 * @returns The full `Set-Cookie` value, or an empty string.
 */
function sessionCookie(response: Response): string {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find((cookie) => cookie.startsWith('slate.sid=')) ?? '';
}

/**
 * Reads the error code of a response, checking that the body has the API's error format.
 *
 * @param response - Supertest response.
 * @returns The error code.
 */
function errorCode(response: Response): string {
  return apiErrorSchema.parse(response.body).error.code;
}

describe('POST /api/auth/register', () => {
  it('creates the account, logs it in and never returns the password hash', async () => {
    const agent = request.agent(app);
    const response = await agent.post('/api/auth/register').send(MIRA);

    expect(response.status).toBe(201);
    expect(userSchema.strict().parse(response.body)).toMatchObject({
      email: MIRA.email,
      displayName: MIRA.displayName,
    });
    expect((await agent.get('/api/auth/me')).body).toEqual(response.body);

    const [row] = await database.db.select().from(users);
    expect(row?.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('T-AUTH-01: answers a duplicate e-mail address with 409, ignoring letter case', async () => {
    await request(app).post('/api/auth/register').send(MIRA).expect(201);
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...MIRA, email: 'MIRA@slate.test' });

    expect(response.status).toBe(409);
    expect(errorCode(response)).toBe('CONFLICT');
    expect(sessionCookie(response)).toBe('');
  });

  it('creates one account when two identical registrations race', async () => {
    const responses = await Promise.all(
      [MIRA, MIRA].map((body) => request(app).post('/api/auth/register').send(body)),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('names every invalid field', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'mira', password: 'short', displayName: '' });

    expect(response.status).toBe(400);
    const { error } = apiErrorSchema.parse(response.body);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.details?.map((d) => d.path)).toEqual(['email', 'password', 'displayName']);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(MIRA).expect(201);
  });

  it('logs in, ignoring letter case in the e-mail address', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/auth/login')
      .send({ ...LOGIN, email: 'Mira@Slate.test' })
      .expect(200);
    await agent.get('/api/auth/me').expect(200);
  });

  it('T-AUTH-02: gives the same 401 for a wrong password and an unknown e-mail', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ ...LOGIN, password: 'wrong horse' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ ...LOGIN, email: 'nobody@slate.test' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(sessionCookie(wrongPassword)).toBe('');
  });

  it('T-AUTH-03: blocks the 6th attempt after 5 failures, even with the right password', async () => {
    const wrong = { ...LOGIN, password: 'wrong horse' };
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await request(app).post('/api/auth/login').send(wrong).expect(401);
    }
    const sixth = await request(app).post('/api/auth/login').send(LOGIN);

    expect(sixth.status).toBe(429);
    expect(errorCode(sixth)).toBe('RATE_LIMITED');
    expect(Number(sixth.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('counts neither successful logins nor invalid forms as failures', async () => {
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      await request(app).post('/api/auth/login').send(LOGIN).expect(200);
      await request(app).post('/api/auth/login').send({ email: 'typo' }).expect(400);
    }
  });

  it('changes the session ID on login and invalidates the old one', async () => {
    const first = await request(app).post('/api/auth/login').send(LOGIN);
    const oldCookie = sessionCookie(first);
    const second = await request(app).post('/api/auth/login').set('Cookie', oldCookie).send(LOGIN);

    expect(sessionCookie(second).split(';')[0]).not.toBe(oldCookie.split(';')[0]);
    await request(app).get('/api/auth/me').set('Cookie', oldCookie).expect(401);
  });
});

describe('session cookie', () => {
  it('is httpOnly and SameSite=Lax, and works over plain HTTP', async () => {
    const cookie = sessionCookie(await request(app).post('/api/auth/register').send(MIRA));
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toContain('Secure');
  });

  it('is Secure when the request came over HTTPS', async () => {
    app.set('trust proxy', 1);
    const response = await request(app)
      .post('/api/auth/register')
      .set('X-Forwarded-Proto', 'https')
      .send(MIRA);
    expect(sessionCookie(response)).toContain('Secure');
  });

  it('is rejected when its signature was changed', async () => {
    const cookie = sessionCookie(await request(app).post('/api/auth/register').send(MIRA));
    const [pair = ''] = cookie.split(';');
    const forged = `${pair.slice(0, -4)}AAAA`;
    await request(app).get('/api/auth/me').set('Cookie', forged).expect(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('revokes the session on the server, not only in the browser', async () => {
    const cookie = sessionCookie(await request(app).post('/api/auth/register').send(MIRA));
    const response = await request(app).post('/api/auth/logout').set('Cookie', cookie);

    expect(response.status).toBe(204);
    expect(sessionCookie(response)).toContain('Expires=Thu, 01 Jan 1970');
    expect(await database.db.select().from(sessions)).toEqual([]);
    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  it('succeeds when nobody is logged in', async () => {
    await request(app).post('/api/auth/logout').expect(204);
  });
});

describe('access control', () => {
  it.each(['/api/auth/me', '/api/projects', '/api/does-not-exist'])(
    'T-AUTH-04: %s without a login is 401 and stores no session',
    async (path) => {
      const response = await request(app).get(path);
      expect(response.status).toBe(401);
      expect(errorCode(response)).toBe('UNAUTHENTICATED');
      expect(sessionCookie(response)).toBe('');
      expect(await database.db.select().from(sessions)).toEqual([]);
    },
  );

  it('answers an unknown endpoint with 404 once logged in', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(MIRA).expect(201);
    const response = await agent.get('/api/does-not-exist');
    expect(response.status).toBe(404);
    expect(errorCode(response)).toBe('NOT_FOUND');
  });

  it('ends the login when the account no longer exists', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(MIRA).expect(201);
    await database.db.delete(users).where(eq(users.email, MIRA.email));
    await agent.get('/api/auth/me').expect(401);
  });
});

describe('request format and headers', () => {
  it('answers malformed JSON with 400 in the API error format', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(response.status).toBe(400);
    expect(errorCode(response)).toBe('BAD_REQUEST');
  });

  it('does not accept form posts, which other sites could send', async () => {
    await request(app).post('/api/auth/login').type('form').send(LOGIN).expect(400);
  });

  it('rejects a body over 100 kB', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ ...LOGIN, padding: 'x'.repeat(110_000) });
    expect(response.status).toBe(413);
  });

  it('sends the security headers and hides the framework', async () => {
    const { headers } = await request(app).get('/api/auth/me');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['cache-control']).toBe('no-store');
    expect(headers).not.toHaveProperty('x-powered-by');
  });
});

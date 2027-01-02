import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apiError } from '../helpers/api.js';
import { createTestApp } from '../helpers/app.js';
import { createTestDatabase, type TestDatabase } from '../helpers/database.js';

let database: TestDatabase;
let directory: string;
let app: Express;

beforeAll(async () => {
  database = await createTestDatabase();
  directory = await mkdtemp(join(tmpdir(), 'slate-client-'));
  await mkdir(join(directory, 'assets'));
  await writeFile(join(directory, 'index.html'), '<!doctype html><title>Slate</title>');
  await writeFile(join(directory, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  await writeFile(join(directory, 'assets', 'index-abc123.js'), 'export {};');
  app = createTestApp(database, { clientDirectory: directory });
});
afterAll(async () => {
  await rm(directory, { recursive: true });
  await database.close();
});

describe('the built client', () => {
  it.each(['/', '/index.html', '/login', '/projects/123/days/456/onset'])(
    'T-WEB-01 is opened by %s and always checked for updates',
    async (path) => {
      const response = await request(app).get(path).expect(200);
      expect(response.text).toContain('<title>Slate</title>');
      expect(response.headers['cache-control']).toBe('no-cache');
      expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    },
  );

  it('T-WEB-02 lets browsers keep files whose name changes with their content', async () => {
    const script = await request(app).get('/assets/index-abc123.js').expect(200);
    expect(script.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    const icon = await request(app).get('/favicon.svg').expect(200);
    expect(icon.headers['cache-control']).toBe('no-cache');
  });

  it('T-WEB-03 never answers with the page where something else was asked for', async () => {
    const oldScript = await request(app).get('/assets/index-old.js').expect(404);
    expect(apiError(oldScript).code).toBe('NOT_FOUND');
    const api = await request(app).get('/api/unknown').expect(401);
    expect(apiError(api).code).toBe('UNAUTHENTICATED');
  });

  it('T-WEB-04 does not give away other files', async () => {
    const response = await request(app).get('/..%2f..%2fetc%2fpasswd');
    expect(response.text).not.toContain('root:');
    const invalid = await request(app).get('/%E0').expect(400);
    expect(apiError(invalid).code).toBe('BAD_REQUEST');
  });

  it('is not served without a folder, as in development', async () => {
    await request(createTestApp(database)).get('/').expect(404);
  });
});

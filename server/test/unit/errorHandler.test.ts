import express from 'express';
import { pino } from 'pino';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../../src/middleware/errorHandler.js';

describe('errorHandler', () => {
  it('logs an unexpected error but does not show it to the client', async () => {
    const lines: string[] = [];
    const logger = pino({}, { write: (line: string) => void lines.push(line) });
    const app = express();
    app.get('/', () => {
      throw new Error('relation "users" does not exist');
    });
    app.use(errorHandler(logger));

    const response = await request(app).get('/');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' },
    });
    expect(lines.join('')).toContain('relation \\"users\\" does not exist');
  });
});

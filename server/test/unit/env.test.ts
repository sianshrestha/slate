import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

const DATABASE_URL = 'postgres://slate:hunter2@localhost:5432/slate';
const SECRET = 'a-random-secret-with-more-than-32-characters';

describe('loadConfig', () => {
  it('uses development defaults when only the database is set', () => {
    const config = loadConfig({ DATABASE_URL });
    expect(config).toMatchObject({ nodeEnv: 'development', port: 3000, databaseUrl: DATABASE_URL });
    expect(config.sessionSecret.length).toBeGreaterThanOrEqual(32);
  });

  it('uses the public weather API unless another address is set', () => {
    expect(loadConfig({ DATABASE_URL }).openMeteoBaseUrl).toBe('https://api.open-meteo.com');
    const OPEN_METEO_BASE_URL = 'http://localhost:4010';
    const config = loadConfig({ DATABASE_URL, OPEN_METEO_BASE_URL });
    expect(config.openMeteoBaseUrl).toBe(OPEN_METEO_BASE_URL);
    expect(() => loadConfig({ DATABASE_URL, OPEN_METEO_BASE_URL: 'weather' })).toThrow(
      /OPEN_METEO_BASE_URL/,
    );
  });

  it('treats empty variables as not set', () => {
    expect(loadConfig({ DATABASE_URL, PORT: '', SESSION_SECRET: '' }).port).toBe(3000);
  });

  it('accepts a strong secret in production', () => {
    const config = loadConfig({ DATABASE_URL, NODE_ENV: 'production', SESSION_SECRET: SECRET });
    expect(config.sessionSecret).toBe(SECRET);
  });

  it.each([
    ['missing', undefined],
    ['too short', 'x'.repeat(31)],
    ['the development default', loadConfig({ DATABASE_URL }).sessionSecret],
  ])('refuses to start in production if the secret is %s', (_case, secret) => {
    expect(() =>
      loadConfig({ DATABASE_URL, NODE_ENV: 'production', SESSION_SECRET: secret }),
    ).toThrow(/SESSION_SECRET/);
  });

  it('names every invalid variable without printing its value', () => {
    let message = '';
    try {
      loadConfig({ DATABASE_URL: 'mysql://root:hunter2@db', PORT: '99999' });
    } catch (error: unknown) {
      message = (error as Error).message;
    }
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('PORT');
    expect(message).not.toContain('hunter2');
  });
});

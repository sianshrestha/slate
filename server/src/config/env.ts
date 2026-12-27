/**
 * Validated configuration. The server refuses to start with a missing or unsafe setting instead of
 * failing later on the first request.
 *
 * @packageDocumentation
 */
import { z } from 'zod';

/** Signs session cookies in development and tests only; rejected in production. */
const DEVELOPMENT_SECRET = 'slate-development-secret-do-not-use-in-production';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgres:// URL' }),
    SESSION_SECRET: z.string().default(DEVELOPMENT_SECRET),
    OPEN_METEO_BASE_URL: z
      .url({ protocol: /^https?$/, error: 'must be an http(s):// URL' })
      .default('https://api.open-meteo.com'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    if (env.SESSION_SECRET.length < 32 || env.SESSION_SECRET === DEVELOPMENT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['SESSION_SECRET'],
        message: 'must be set to a random value of at least 32 characters in production',
      });
    }
  });

/** Settings of the running server. */
export interface Config {
  /** Runtime mode. */
  nodeEnv: 'development' | 'test' | 'production';
  /** HTTP port. */
  port: number;
  /** PostgreSQL connection URL. */
  databaseUrl: string;
  /** Key that signs session cookies. */
  sessionSecret: string;
  /** Address of the weather forecast API. */
  openMeteoBaseUrl: string;
}

/**
 * Reads and validates the configuration. Empty variables count as not set.
 *
 * @param env - Environment variables, normally `process.env`.
 * @returns The validated configuration.
 * @throws {Error} Names every invalid variable (never its value, which may be a secret).
 */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(present);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid configuration:\n${problems.join('\n')}`);
  }
  const { NODE_ENV, PORT, DATABASE_URL, SESSION_SECRET, OPEN_METEO_BASE_URL } = result.data;
  return {
    nodeEnv: NODE_ENV,
    port: PORT,
    databaseUrl: DATABASE_URL,
    sessionSecret: SESSION_SECRET,
    openMeteoBaseUrl: OPEN_METEO_BASE_URL,
  };
}

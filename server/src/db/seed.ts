/**
 * Creates the demo account and its project: `npm run db:seed`.
 *
 * - `--today` plans the day so that it is under way right now, to try out the on-set mode.
 * - `--if-missing` does nothing if the demo account exists; used when the container starts.
 *
 * @packageDocumentation
 */
import { DEMO_LOGIN } from '@slate/shared';
import { and, eq } from 'drizzle-orm';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { hashPassword } from '../services/passwords.js';
import { connectDatabase, type Database } from './client.js';
import { DEMO_PROJECT, DEMO_SCENES, demoDayUnderWay, planDemoDay } from './demoProject.js';
import { dayShots, projects, scenes, shootDays, shots, users } from './schema.js';

/** How the demo project is created. */
export interface SeedOptions {
  /** The current time. */
  now: Date;
  /** Plan the day so that it is under way right now. */
  today?: boolean;
  /** Leave an existing demo account as it is. */
  ifMissing?: boolean;
}

/**
 * Creates the demo account if necessary and puts the demo project back into its original state,
 * with a new date. Other projects of the account, and other accounts, are not touched.
 *
 * @param db - Database to fill.
 * @param options - Time and variants.
 * @returns Date of the shoot day, or `null` if nothing was changed.
 */
export async function seedDemo(db: Database, options: SeedOptions): Promise<string | null> {
  const { now, today = false, ifMissing = false } = options;
  const passwordHash = await hashPassword(DEMO_LOGIN.password);
  const { day, doneAt } = today ? demoDayUnderWay(now) : { day: planDemoDay(now), doneAt: [] };

  return db.transaction(async (tx) => {
    const account = { email: DEMO_LOGIN.email, passwordHash, displayName: 'Mira (demo)' };
    const [created] = await tx.insert(users).values(account).onConflictDoNothing().returning();
    if (!created && ifMissing) return null;

    // An existing account gets the documented password again.
    const [user] = created
      ? [created]
      : await tx
          .update(users)
          .set({ passwordHash })
          .where(eq(users.email, DEMO_LOGIN.email))
          .returning();
    const ownerId = user!.id;

    await tx
      .delete(projects)
      .where(and(eq(projects.ownerId, ownerId), eq(projects.title, DEMO_PROJECT.title)));
    const [project] = await tx
      .insert(projects)
      .values({ ownerId, ...DEMO_PROJECT })
      .returning();
    const projectId = project!.id;
    const [shootDay] = await tx
      .insert(shootDays)
      .values({ projectId, ...day })
      .returning();

    let position = 0;
    for (const { shots: planned, ...values } of DEMO_SCENES) {
      const [scene] = await tx
        .insert(scenes)
        .values({ projectId, ...values })
        .returning();
      for (const shot of planned) {
        const done = doneAt[position];
        const [row] = await tx
          .insert(shots)
          .values({ sceneId: scene!.id, ...shot, ...(done && { status: 'DONE', doneAt: done }) })
          .returning();
        await tx.insert(dayShots).values({ shootDayId: shootDay!.id, shotId: row!.id, position });
        position += 1;
      }
    }
    return day.date;
  });
}

// Run only when executed directly (not when imported), as in migrate.ts.
const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  const { values } = parseArgs({
    options: { today: { type: 'boolean' }, 'if-missing': { type: 'boolean' } },
  });
  const url = process.env.DATABASE_URL;
  if (!url) {
    process.stderr.write('DATABASE_URL is not set (copy .env.example to .env).\n');
    process.exit(1);
  }
  const { db, pool } = connectDatabase(url);
  try {
    const date = await seedDemo(db, {
      now: new Date(),
      today: values.today,
      ifMissing: values['if-missing'],
    });
    process.stdout.write(
      date === null
        ? 'The demo account exists already; nothing was changed.\n'
        : `Demo project created. Shoot day: ${date}. Log in as ${DEMO_LOGIN.email} with the password ${DEMO_LOGIN.password}\n`,
    );
  } finally {
    await pool.end();
  }
}

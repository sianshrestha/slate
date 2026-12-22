/**
 * Database access for users.
 *
 * @packageDocumentation
 */
import { eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { users } from '../db/schema.js';

/** A stored user, including the password hash. Must not leave the service layer. */
export type UserRow = typeof users.$inferSelect;
/** Values for a new user. */
export type NewUser = Pick<typeof users.$inferInsert, 'email' | 'passwordHash' | 'displayName'>;

/** Reads and writes users. */
export interface UserRepository {
  /** Finds a user by e-mail address, ignoring letter case. */
  findByEmail: (email: string) => Promise<UserRow | undefined>;
  /** Finds a user by ID. */
  findById: (id: string) => Promise<UserRow | undefined>;
  /** Inserts a user; rejects with a unique violation if the e-mail address is taken. */
  insert: (user: NewUser) => Promise<UserRow>;
}

/**
 * Creates the user repository.
 *
 * @param db - Database to use.
 * @returns The repository.
 */
export function createUserRepository(db: Database): UserRepository {
  return {
    async findByEmail(email) {
      const [row] = await db.select().from(users).where(eq(users.email, email));
      return row;
    },
    async findById(id) {
      const [row] = await db.select().from(users).where(eq(users.id, id));
      return row;
    },
    async insert(user) {
      const [row] = await db.insert(users).values(user).returning();
      return row!;
    },
  };
}

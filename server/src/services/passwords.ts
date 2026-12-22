/**
 * Password hashing with argon2id.
 *
 * @packageDocumentation
 */
import { hash, verify } from '@node-rs/argon2';

/**
 * argon2id cost: 19 MiB memory, 2 passes, 1 lane (the OWASP minimum recommendation). argon2id is
 * the library's default algorithm. The cost is stored in each hash, so it can be raised later
 * without invalidating existing ones.
 */
const COST = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/**
 * Hashes a password with a random salt.
 *
 * @param password - The plain password.
 * @returns The encoded hash, including salt and cost.
 */
export function hashPassword(password: string): Promise<string> {
  return hash(password, COST);
}

/** Hash that no login can match, created on first use. */
let decoyHash: Promise<string> | undefined;

/**
 * Checks a password. Without a stored hash (unknown e-mail address) it still does the same amount
 * of work and returns `false`, so the response time does not reveal whether an account exists.
 *
 * @param password - The plain password to check.
 * @param storedHash - The user's hash, or `undefined` if there is no such user.
 * @returns `true` only if a stored hash was given and the password matches it.
 */
export async function verifyPassword(
  password: string,
  storedHash: string | undefined,
): Promise<boolean> {
  if (storedHash === undefined) {
    decoyHash ??= hashPassword('no account uses this password');
    await verify(await decoyHash, password);
    return false;
  }
  return verify(storedHash, password);
}

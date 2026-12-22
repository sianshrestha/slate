/**
 * Accounts: registering, checking a login, and looking up the current user.
 *
 * @packageDocumentation
 */
import type { LoginInput, RegisterInput, User } from '@slate/shared';
import { isUniqueViolation } from '../db/errors.js';
import { ConflictError, UnauthenticatedError } from '../errors.js';
import type { UserRepository, UserRow } from '../repositories/userRepository.js';
import { hashPassword, verifyPassword } from './passwords.js';

/** Account operations. Knows nothing about HTTP or sessions. */
export interface AuthService {
  /** Creates an account; throws {@link ConflictError} if the e-mail address is taken. */
  register: (input: RegisterInput) => Promise<User>;
  /** Checks the credentials; throws {@link UnauthenticatedError} if they are wrong. */
  login: (input: LoginInput) => Promise<User>;
  /** Returns a logged-in user; throws {@link UnauthenticatedError} if the account is gone. */
  getUser: (id: string) => Promise<User>;
}

/**
 * Creates the account service.
 *
 * @param users - User repository.
 * @returns The service.
 */
export function createAuthService(users: UserRepository): AuthService {
  return {
    async register({ email, password, displayName }) {
      const passwordHash = await hashPassword(password);
      try {
        return toUser(await users.insert({ email, passwordHash, displayName }));
      } catch (error: unknown) {
        if (isUniqueViolation(error, 'users_email_unique')) {
          throw new ConflictError('An account with this e-mail address already exists.');
        }
        throw error;
      }
    },

    async login({ email, password }) {
      const user = await users.findByEmail(email);
      const matches = await verifyPassword(password, user?.passwordHash);
      if (!user || !matches) {
        // One message for both cases, so it does not reveal which e-mail addresses have accounts.
        throw new UnauthenticatedError('E-mail address or password is incorrect.');
      }
      return toUser(user);
    },

    async getUser(id) {
      const user = await users.findById(id);
      if (!user) throw new UnauthenticatedError();
      return toUser(user);
    },
  };
}

/**
 * Picks the public fields, so the password hash cannot leak into a response.
 *
 * @param row - The stored user.
 * @returns The user as the API returns it.
 */
function toUser(row: UserRow): User {
  return { id: row.id, email: row.email, displayName: row.displayName };
}

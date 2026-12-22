import { describe, expect, it } from 'vitest';
import { loginSchema, PASSWORD_LENGTH, registerSchema } from '../src/index.js';

const valid = { email: 'mira@slate.test', password: 'correct horse', displayName: 'Mira' };

describe('registerSchema', () => {
  it('trims the e-mail address and name but never the password', () => {
    const parsed = registerSchema.parse({
      email: '  mira@slate.test ',
      password: '  spaces are fine  ',
      displayName: ' Mira ',
    });
    expect(parsed).toEqual({ ...valid, password: '  spaces are fine  ' });
  });

  it.each([
    [PASSWORD_LENGTH.min - 1, false],
    [PASSWORD_LENGTH.min, true],
    [PASSWORD_LENGTH.max, true],
    [PASSWORD_LENGTH.max + 1, false],
  ])('password of %i characters: accepted = %s', (length, accepted) => {
    const result = registerSchema.safeParse({ ...valid, password: 'x'.repeat(length) });
    expect(result.success).toBe(accepted);
  });

  it.each(['', 'mira', 'mira@', '@slate.test', 'a b@slate.test'])(
    'rejects e-mail "%s"',
    (email) => {
      expect(registerSchema.safeParse({ ...valid, email }).success).toBe(false);
    },
  );

  it('rejects a name of only spaces', () => {
    expect(registerSchema.safeParse({ ...valid, displayName: '   ' }).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts a password shorter than the registration minimum', () => {
    expect(loginSchema.safeParse({ email: valid.email, password: 'short' }).success).toBe(true);
  });
});

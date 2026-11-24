import { describe, expect, it } from 'vitest';
import { normalizeUsername, validateAccountFields } from './accountFields';

describe('account field checks (D-041)', () => {
  it('accepts usernames of 3–32 characters among a–z, 0–9, ".", "_" and "-", any case', () => {
    for (const ok of ['abc', 'Nadia.B', '  karim_s-2 ', 'a'.repeat(32)]) {
      expect(validateAccountFields({ username: ok }), ok).toEqual({});
    }
    expect(normalizeUsername('  Nadia.B ')).toBe('nadia.b');
  });

  it('refuses short, long, spaced, accented and email-like usernames', () => {
    for (const bad of ['ab', 'a'.repeat(33), 'has space', 'élodie', 'name@shop', '']) {
      expect(validateAccountFields({ username: bad }), bad).toEqual({
        username: 'errUsernameInvalid',
      });
    }
  });

  it('checks the phone with the checkout rule', () => {
    expect(validateAccountFields({ phone: '0661 23 45 67' })).toEqual({});
    expect(validateAccountFields({ phone: '+213 21 23 45 67' })).toEqual({});
    expect(validateAccountFields({ phone: '0812345678' })).toEqual({ phone: 'errPhoneInvalid' });
    expect(validateAccountFields({ phone: '' })).toEqual({ phone: 'errPhoneInvalid' });
  });

  it('treats the email as optional', () => {
    expect(validateAccountFields({ email: '' })).toEqual({});
    expect(validateAccountFields({ email: 'nadia@shop.dz' })).toEqual({});
    expect(validateAccountFields({ email: 'nadia@' })).toEqual({ email: 'errEmailInvalid' });
  });

  it('skips fields that are not on the form', () => {
    expect(validateAccountFields({})).toEqual({});
  });
});

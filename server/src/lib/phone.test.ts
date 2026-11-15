import { describe, expect, it } from 'vitest';
import { normalizeAlgerianPhone } from './phone.js';

describe('normalizeAlgerianPhone', () => {
  it('accepts mobile and landline numbers in local and international forms', () => {
    expect(normalizeAlgerianPhone('0551 23 45 67')).toBe('0551234567');
    expect(normalizeAlgerianPhone('+213 661-23-45-67')).toBe('0661234567');
    expect(normalizeAlgerianPhone('00213771234567')).toBe('0771234567');
    expect(normalizeAlgerianPhone('021 12 34 56')).toBe('021123456');
  });

  it('rejects foreign, short, or non-numeric input', () => {
    expect(normalizeAlgerianPhone('+33612345678')).toBeNull();
    expect(normalizeAlgerianPhone('055123456')).toBeNull();
    expect(normalizeAlgerianPhone('0851234567')).toBeNull();
    expect(normalizeAlgerianPhone('abc')).toBeNull();
    expect(normalizeAlgerianPhone('')).toBeNull();
  });
});

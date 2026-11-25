import { describe, expect, it } from 'vitest';
import { sanitizePhone } from './phone';

describe('sanitizePhone', () => {
  it('keeps digits only', () => {
    expect(sanitizePhone('05a5-0.1 2(3)4')).toBe('05501234');
    expect(sanitizePhone('abc+*#')).toBe('');
  });

  it('caps at 10 digits', () => {
    expect(sanitizePhone('055012345678')).toBe('0550123456');
  });

  it('removes spaces from a pasted number before capping', () => {
    expect(sanitizePhone('05 50 12 34 56')).toBe('0550123456');
  });

  it('turns an international prefix into the local form', () => {
    expect(sanitizePhone('+213 550 12 34 56')).toBe('0550123456');
    expect(sanitizePhone('00213550123456')).toBe('0550123456');
  });
});

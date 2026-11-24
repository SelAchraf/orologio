import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('account initials', () => {
  it('takes the first and last words', () => {
    expect(initials('Dev Admin')).toBe('DA');
    expect(initials('  nadia  ben   ali ')).toBe('NA');
    expect(initials('Nadia')).toBe('N');
  });

  it('works with Arabic names and falls back to the username', () => {
    expect(initials('كريم البائع')).toBe('كا');
    expect(initials('   ', 'qa.vendeur')).toBe('Q');
    expect(initials('')).toBe('?');
  });
});

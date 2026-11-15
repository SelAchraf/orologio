import { describe, expect, it } from 'vitest';
import { formatPrice } from './format';
import { switchLocalePath } from './paths';

describe('formatPrice', () => {
  it('formats DZD for French and Arabic with Western digits', () => {
    expect(formatPrice('45000', 'fr')).toMatch(/^45\s?000 DA$/);
    expect(formatPrice('39999.5', 'fr')).toMatch(/^39\s?999,5 DA$/);
    expect(formatPrice('45000', 'ar')).toMatch(/^45[\s.]?000 د\.ج$/);
    expect(formatPrice('45000', 'ar')).not.toMatch(/[٠-٩]/);
  });

  it('returns an empty string for invalid input', () => {
    expect(formatPrice('abc', 'fr')).toBe('');
  });
});

describe('switchLocalePath', () => {
  it('swaps the locale prefix and keeps the rest', () => {
    expect(switchLocalePath('/fr/shop/hommes', '?page=2', 'ar')).toBe('/ar/shop/hommes?page=2');
    expect(switchLocalePath('/ar', '', 'fr')).toBe('/fr');
  });
});

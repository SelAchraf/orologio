import { describe, expect, it } from 'vitest';
import { NEW_PRODUCT_DAYS, isNewProduct } from './new-product';

const now = new Date('2026-11-22T12:00:00.000Z');
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

describe('isNewProduct', () => {
  it('uses a 30-day window', () => {
    expect(NEW_PRODUCT_DAYS).toBe(30);
  });

  it('is new when published today or within the window', () => {
    expect(isNewProduct(daysAgo(0), now)).toBe(true);
    expect(isNewProduct(daysAgo(12), now)).toBe(true);
  });

  it('is new at exactly 30 days', () => {
    expect(isNewProduct(daysAgo(30), now)).toBe(true);
  });

  it('is not new one millisecond after 30 days, nor at 31 days', () => {
    const justOver = new Date(Date.parse(daysAgo(30)) - 1).toISOString();
    expect(isNewProduct(justOver, now)).toBe(false);
    expect(isNewProduct(daysAgo(31), now)).toBe(false);
  });

  it('is not new without a publication date or with an unreadable one', () => {
    expect(isNewProduct(null, now)).toBe(false);
    expect(isNewProduct(undefined, now)).toBe(false);
    expect(isNewProduct('', now)).toBe(false);
    expect(isNewProduct('not-a-date', now)).toBe(false);
  });

  it('treats a future date (server clock ahead of the browser) as new', () => {
    expect(isNewProduct(daysAgo(-1), now)).toBe(true);
  });

  it('defaults to the current time', () => {
    expect(isNewProduct(new Date().toISOString())).toBe(true);
    expect(isNewProduct('2000-01-01T00:00:00.000Z')).toBe(false);
  });
});

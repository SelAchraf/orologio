import { describe, expect, it } from 'vitest';
import { readVariant } from './form';

function variantForm(overrides: Record<string, string> = {}) {
  const form = new FormData();
  const fields = {
    sku: ' ORO-001 ',
    variantNameFr: 'Standard',
    variantNameAr: 'قياسية',
    price: '45000',
    stockQuantity: '4',
    sortOrder: '2',
    isActive: 'on',
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

describe('readVariant', () => {
  it('reads and trims the variant fields; the default flag is never taken from the form', () => {
    expect(readVariant(variantForm())).toEqual({
      sku: 'ORO-001',
      nameFr: 'Standard',
      nameAr: 'قياسية',
      price: '45000',
      stockQuantity: 4,
      sortOrder: 2,
      isActive: true,
      isDefault: false,
    });
  });

  it('rejects amounts the API would refuse', () => {
    for (const price of ['', '-5', '12.345', '1,5', 'abc']) {
      expect(readVariant(variantForm({ price }))).toBeNull();
    }
    expect(readVariant(variantForm({ price: '1999.50' }))?.price).toBe('1999.50');
  });

  it('treats a missing checkbox as inactive', () => {
    const form = variantForm();
    form.delete('isActive');
    expect(readVariant(form)?.isActive).toBe(false);
  });
});

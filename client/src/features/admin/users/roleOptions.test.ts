import { describe, expect, it } from 'vitest';
import { roleOptions } from './roleOptions';

describe('roles the user form offers (D-042)', () => {
  it('offers ADMIN and SELLER to the super admin', () => {
    expect(roleOptions('SUPER_ADMIN')).toEqual(['SELLER', 'ADMIN']);
  });

  it('offers only SELLER to an admin, so the select is hidden', () => {
    expect(roleOptions('ADMIN')).toEqual(['SELLER']);
  });

  it('never offers SUPER_ADMIN, and nothing to a seller', () => {
    expect(roleOptions('SUPER_ADMIN')).not.toContain('SUPER_ADMIN');
    expect(roleOptions('SELLER')).toEqual([]);
  });
});

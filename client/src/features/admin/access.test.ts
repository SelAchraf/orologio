import { describe, expect, it } from 'vitest';
import {
  ADMIN_ONLY,
  ALL_STAFF,
  adminOnlyRedirect,
  afterSignInPath,
  isAdminRole,
  landingPath,
  navForRole,
} from './access';

const items = [
  { key: 'dashboard', roles: ADMIN_ONLY },
  { key: 'boutique', roles: ALL_STAFF },
  { key: 'orders', roles: ALL_STAFF },
  { key: 'products', roles: ADMIN_ONLY },
  { key: 'users', roles: ADMIN_ONLY },
];

describe('admin access by role (D-040)', () => {
  it('shows a seller only the boutique sale and orders, in order', () => {
    expect(navForRole(items, 'SELLER').map((i) => i.key)).toEqual(['boutique', 'orders']);
  });

  it('shows an admin and the super admin every item', () => {
    for (const role of ['ADMIN', 'SUPER_ADMIN'] as const) {
      expect(navForRole(items, role).map((i) => i.key)).toEqual(items.map((i) => i.key));
    }
  });

  it('treats the super admin as an admin (D-042)', () => {
    expect(isAdminRole('SUPER_ADMIN')).toBe(true);
    expect(isAdminRole('ADMIN')).toBe(true);
    expect(isAdminRole('SELLER')).toBe(false);
    expect(adminOnlyRedirect({ role: 'SUPER_ADMIN' }, 'ar')).toBeNull();
    expect(landingPath('ar', 'SUPER_ADMIN')).toBe('/ar/admin');
  });

  it('sends a seller from an admin-only screen to the boutique sale', () => {
    expect(adminOnlyRedirect({ role: 'SELLER' }, 'fr')).toBe('/fr/admin/boutique');
    expect(adminOnlyRedirect({ role: 'SELLER' }, 'ar')).toBe('/ar/admin/boutique');
    expect(adminOnlyRedirect({ role: 'ADMIN' }, 'fr')).toBeNull();
  });

  it('lands each role on its first screen, after any forced password change', () => {
    expect(landingPath('fr', 'ADMIN')).toBe('/fr/admin');
    expect(landingPath('fr', 'SELLER')).toBe('/fr/admin/boutique');
    const done = { mustChangePassword: false, phoneMissing: false };
    expect(afterSignInPath({ role: 'SELLER', ...done, mustChangePassword: true }, 'ar')).toBe(
      '/ar/admin/password',
    );
    // An account migrated from email sign-in enters its phone first (D-041).
    expect(afterSignInPath({ role: 'ADMIN', ...done, phoneMissing: true }, 'fr')).toBe(
      '/fr/admin/password',
    );
    expect(afterSignInPath({ role: 'SELLER', ...done }, 'ar')).toBe('/ar/admin/boutique');
  });
});

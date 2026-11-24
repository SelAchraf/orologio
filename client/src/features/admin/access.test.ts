import { describe, expect, it } from 'vitest';
import {
  ADMIN_ONLY,
  ALL_STAFF,
  adminOnlyRedirect,
  afterSignInPath,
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

  it('shows an admin every item', () => {
    expect(navForRole(items, 'ADMIN').map((i) => i.key)).toEqual(items.map((i) => i.key));
  });

  it('sends a seller from an admin-only screen to the boutique sale', () => {
    expect(adminOnlyRedirect({ role: 'SELLER' }, 'fr')).toBe('/fr/admin/boutique');
    expect(adminOnlyRedirect({ role: 'SELLER' }, 'ar')).toBe('/ar/admin/boutique');
    expect(adminOnlyRedirect({ role: 'ADMIN' }, 'fr')).toBeNull();
  });

  it('lands each role on its first screen, after any forced password change', () => {
    expect(landingPath('fr', 'ADMIN')).toBe('/fr/admin');
    expect(landingPath('fr', 'SELLER')).toBe('/fr/admin/boutique');
    expect(afterSignInPath({ role: 'SELLER', mustChangePassword: true }, 'ar')).toBe(
      '/ar/admin/password',
    );
    expect(afterSignInPath({ role: 'SELLER', mustChangePassword: false }, 'ar')).toBe(
      '/ar/admin/boutique',
    );
  });
});

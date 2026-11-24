import { adminPaths } from '@/lib/paths';
import type { Locale } from '@/lib/i18n';
import type { AdminUser, StaffRole } from '@/types/admin';

/**
 * Who sees what in the admin panel (D-040). The server enforces the same rules; these only keep
 * the interface from offering screens a seller cannot use.
 */
export const ADMIN_ONLY: readonly StaffRole[] = ['ADMIN'];
export const ALL_STAFF: readonly StaffRole[] = ['ADMIN', 'SELLER'];

/** Keeps the nav items the role may open, in their order. */
export function navForRole<T extends { roles: readonly StaffRole[] }>(
  items: readonly T[],
  role: StaffRole,
): T[] {
  return items.filter((item) => item.roles.includes(role));
}

/** First screen after sign-in: the dashboard for an admin, the boutique sale for a seller. */
export function landingPath(locale: Locale, role: StaffRole): string {
  return role === 'ADMIN' ? adminPaths.dashboard(locale) : adminPaths.boutique(locale);
}

/** Where to send a user who opened an admin-only screen, or null when they may stay. */
export function adminOnlyRedirect(user: Pick<AdminUser, 'role'>, locale: Locale): string | null {
  return user.role === 'ADMIN' ? null : landingPath(locale, user.role);
}

/**
 * Whether the account must be completed before the panel opens: a password set by an admin
 * (D-040) or the placeholder phone of an account migrated from email sign-in (D-041).
 */
export function needsAccountSetup(user: Pick<AdminUser, 'mustChangePassword' | 'phoneMissing'>) {
  return user.mustChangePassword || user.phoneMissing;
}

/** Where a signed-in user goes next: the account setup screen first, then their landing. */
export function afterSignInPath(
  user: Pick<AdminUser, 'role' | 'mustChangePassword' | 'phoneMissing'>,
  locale: Locale,
): string {
  return needsAccountSetup(user)
    ? adminPaths.passwordSetup(locale)
    : landingPath(locale, user.role);
}

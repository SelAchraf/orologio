import type { UserRole } from '../generated/prisma/enums.js';

/**
 * Roles with full access to the admin panel (D-040, D-042). The super admin (the boutique owner)
 * has every ADMIN permission; only user management tells them apart (users.permissions.ts).
 */
export const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN'] as const satisfies readonly UserRole[];

export function isAdminRole(role: UserRole): boolean {
  return (ADMIN_ROLES as readonly UserRole[]).includes(role);
}

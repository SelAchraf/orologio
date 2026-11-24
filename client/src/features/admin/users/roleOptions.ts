import type { AssignableRole, StaffRole } from '@/types/admin';

/**
 * Roles the user form offers to the signed-in user (D-042): the super admin gives ADMIN or
 * SELLER, an admin only SELLER. Mirrors the server's `assignableRoles`, which has the last word
 * (403 ROLE_NOT_ALLOWED); with a single choice the form hides the select.
 */
export function roleOptions(actorRole: StaffRole): AssignableRole[] {
  if (actorRole === 'SUPER_ADMIN') return ['SELLER', 'ADMIN'];
  if (actorRole === 'ADMIN') return ['SELLER'];
  return [];
}

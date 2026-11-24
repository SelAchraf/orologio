import { AppError } from '../../lib/errors.js';
import type { UserRole } from '../../generated/prisma/enums.js';
import type { AssignableRole } from './users.schemas.js';

/** The person acting, or the account acted on: only the id and role matter here. */
export interface AccountRef {
  id: string;
  role: UserRole;
}

/**
 * Who manages whom (D-042): the super admin manages ADMIN and SELLER accounts, an admin manages
 * SELLER accounts, a seller manages none. These are also the roles each one may give.
 */
const MANAGED_ROLES: Partial<Record<UserRole, readonly AssignableRole[]>> = {
  SUPER_ADMIN: ['ADMIN', 'SELLER'],
  ADMIN: ['SELLER'],
};

/** Roles `actorRole` may give when creating an account or changing a role. */
export function assignableRoles(actorRole: UserRole): readonly AssignableRole[] {
  return MANAGED_ROLES[actorRole] ?? [];
}

/**
 * Whether `actor` may edit, deactivate, reset or delete `target`. Everyone may edit their own
 * account; the SELF_CHANGE and SUPER_ADMIN_PROTECTED rules still apply on top (users.service.ts).
 */
export function canManage(actor: AccountRef, target: AccountRef): boolean {
  if (actor.id === target.id) return true;
  return (assignableRoles(actor.role) as readonly UserRole[]).includes(target.role);
}

export function roleNotAllowed() {
  return new AppError(403, 'ROLE_NOT_ALLOWED', 'Your role cannot manage this account or role');
}

export function superAdminProtected() {
  return new AppError(
    409,
    'SUPER_ADMIN_PROTECTED',
    "The owner's account cannot be deactivated, demoted, deleted or reset here",
  );
}

export function selfChange(message = 'You cannot deactivate, demote or delete your own account') {
  return new AppError(409, 'SELF_CHANGE', message);
}

import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';
import { paginate, pageMeta } from '../../lib/pagination.js';
import { lockUsers } from './users.guards.js';
import { isPhoneMissing, rethrowTaken } from './users.errors.js';
import {
  assignableRoles,
  canManage,
  roleNotAllowed,
  selfChange,
  superAdminProtected,
  type AccountRef,
} from './users.permissions.js';
import {
  STAFF_ROLES,
  type CreateUserInput,
  type ListUsersQuery,
  type UpdateUserInput,
} from './users.schemas.js';

/** Never includes the password hash. */
const rowSelect = {
  id: true,
  username: true,
  fullName: true,
  phone: true,
  email: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

const detailSelect = {
  ...rowSelect,
  _count: { select: { ordersCreated: true, statusChanges: true, stockMovements: true } },
} as const;

type DetailRecord = Prisma.UserGetPayload<{ select: typeof detailSelect }>;
type RowRecord = Prisma.UserGetPayload<{ select: typeof rowSelect }>;

/** Adds `phoneMissing` (D-041) and whether `actor` may manage the account (D-042). */
function toRow<T extends RowRecord>(user: T, actor: AccountRef) {
  return { ...user, phoneMissing: isPhoneMissing(user.phone), canManage: canManage(actor, user) };
}

/** Only staff accounts are managed here; CUSTOMER rows (D-015) are never listed or touched. */
const staffOnly = { role: { in: [...STAFF_ROLES] } } satisfies Prisma.UserWhereInput;

function toDetail({ _count, ...user }: DetailRecord, actor: AccountRef) {
  const hasHistory = _count.ordersCreated + _count.statusChanges + _count.stockMovements > 0;
  return { ...toRow(user, actor), hasHistory };
}

/** Every account, read-only or not: an admin sees the super admin and other admins too (D-042). */
export async function list(actor: AccountRef, query: ListUsersQuery) {
  const where: Prisma.UserWhereInput = {
    ...staffOnly,
    ...(query.role ? { role: query.role } : {}),
    ...(query.status ? { isActive: query.status === 'active' } : {}),
    ...(query.search
      ? {
          OR: [
            { username: { contains: query.search, mode: 'insensitive' } },
            { fullName: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search.replace(/[\s.\-()]/g, '') } },
          ],
        }
      : {}),
  };
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: rowSelect,
      orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
      ...paginate(query),
    }),
    prisma.user.count({ where }),
  ]);
  return { users: users.map((user) => toRow(user, actor)), meta: pageMeta(query, total) };
}

export async function get(actor: AccountRef, id: string) {
  const user = await prisma.user.findFirst({ where: { id, ...staffOnly }, select: detailSelect });
  if (!user) throw AppError.notFound('User not found');
  return toDetail(user, actor);
}

/**
 * The acting user as stored now, read under the users lock: a role changed or an account
 * deactivated since the session was loaded is taken into account (D-042).
 */
async function lockActor(tx: Prisma.TransactionClient, actorId: string): Promise<AccountRef> {
  await lockUsers(tx);
  const actor = await tx.user.findFirst({
    where: { id: actorId, isActive: true },
    select: { id: true, role: true },
  });
  if (!actor || assignableRoles(actor.role).length === 0) throw AppError.forbidden();
  return actor;
}

export async function create(actorId: string, input: CreateUserInput) {
  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.$transaction(async (tx) => {
      const actor = await lockActor(tx, actorId);
      if (!assignableRoles(actor.role).includes(input.role)) throw roleNotAllowed();
      const user = await tx.user.create({
        data: {
          username: input.username,
          fullName: input.fullName,
          phone: input.phone,
          email: input.email,
          role: input.role,
          passwordHash,
          mustChangePassword: true,
        },
        select: detailSelect,
      });
      return toDetail(user, actor);
    });
  } catch (err) {
    rethrowTaken(err);
  }
}

type Target = AccountRef & { username: string; isActive: boolean };

async function findTarget(tx: Prisma.TransactionClient, id: string): Promise<Target> {
  const target = await tx.user.findFirst({
    where: { id, ...staffOnly },
    select: { id: true, username: true, role: true, isActive: true },
  });
  if (!target) throw AppError.notFound('User not found');
  return target;
}

/**
 * Rules for every change to an existing account (D-040, D-042), in this order (`update` first
 * refuses any role change on a super admin with SUPER_ADMIN_PROTECTED, whoever sends it, and
 * afterwards your own username with SELF_CHANGE):
 * 1. the actor must manage the target (403 ROLE_NOT_ALLOWED);
 * 2. the super admin is never deactivated, demoted, deleted or reset here, even by itself
 *    (409 SUPER_ADMIN_PROTECTED), so one active super admin always remains;
 * 3. nobody deactivates, demotes, deletes or resets their own account (409 SELF_CHANGE).
 * `removes` is true for a deactivation, a role change, a delete or a password reset.
 */
function assertMayChange(
  actor: AccountRef,
  target: Target,
  removes: boolean,
  selfMessage?: string,
) {
  if (!canManage(actor, target)) throw roleNotAllowed();
  if (!removes) return;
  if (target.role === 'SUPER_ADMIN') throw superAdminProtected();
  if (target.id === actor.id) throw selfChange(selfMessage);
}

export async function update(actorId: string, id: string, input: UpdateUserInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const actor = await lockActor(tx, actorId);
      const target = await findTarget(tx, id);
      const deactivates = input.isActive === false && target.isActive;
      const changesRole = input.role !== undefined && input.role !== target.role;
      const renamed = input.username !== undefined && input.username !== target.username;
      // The SUPER_ADMIN role is locked (D-042): no request changes it, whoever sends it.
      if (changesRole && target.role === 'SUPER_ADMIN') throw superAdminProtected();
      assertMayChange(actor, target, deactivates || changesRole);
      // Your own username: the super admin uses Mon compte (password confirmed); others cannot.
      if (renamed && target.id === actor.id) {
        throw selfChange(
          'Your own username is changed from your account page, or by an administrator',
        );
      }
      if (changesRole && !assignableRoles(actor.role).includes(input.role!)) {
        throw roleNotAllowed();
      }

      // A new username signs the person out everywhere, like a deactivation (D-041).
      const updated = await tx.user.update({ where: { id }, data: input, select: detailSelect });
      if (deactivates || renamed) await tx.session.deleteMany({ where: { userId: id } });
      return toDetail(updated, actor);
    });
  } catch (err) {
    rethrowTaken(err);
  }
}

/** Sets a temporary password, forces a change at next login and ends the user's sessions. */
export async function resetPassword(actorId: string, id: string, password: string) {
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const actor = await lockActor(tx, actorId);
    const target = await findTarget(tx, id);
    assertMayChange(actor, target, true, 'Change your own password from your account page');
    const updated = await tx.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: true },
      select: detailSelect,
    });
    await tx.session.deleteMany({ where: { userId: id } });
    return toDetail(updated, actor);
  });
}

/** Hard delete, only for an account with no history (orders, status changes, stock movements). */
export async function remove(actorId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    const actor = await lockActor(tx, actorId);
    const target = await findTarget(tx, id);
    assertMayChange(actor, target, true);
    const { _count } = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { _count: detailSelect._count },
    });
    if (_count.ordersCreated + _count.statusChanges + _count.stockMovements > 0) {
      throw new AppError(
        409,
        'USER_HAS_HISTORY',
        'This account has recorded activity; deactivate it instead',
      );
    }
    await tx.user.delete({ where: { id } });
  });
}

import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';
import { paginate, pageMeta } from '../../lib/pagination.js';
import { countOtherActiveAdmins, lockUsers } from './users.guards.js';
import { isPhoneMissing, rethrowTaken } from './users.errors.js';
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

/** Adds `phoneMissing` for accounts still on the D-041 placeholder phone. */
function toRow<T extends RowRecord>(user: T) {
  return { ...user, phoneMissing: isPhoneMissing(user.phone) };
}

/** Only staff accounts are managed here; CUSTOMER rows (D-015) are never listed or touched. */
const staffOnly = { role: { in: [...STAFF_ROLES] } } satisfies Prisma.UserWhereInput;

function toDetail({ _count, ...user }: DetailRecord) {
  const hasHistory = _count.ordersCreated + _count.statusChanges + _count.stockMovements > 0;
  return { ...toRow(user), hasHistory };
}

export async function list(query: ListUsersQuery) {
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
  return { users: users.map(toRow), meta: pageMeta(query, total) };
}

export async function get(id: string) {
  const user = await prisma.user.findFirst({ where: { id, ...staffOnly }, select: detailSelect });
  if (!user) throw AppError.notFound('User not found');
  return toDetail(user);
}

export async function create(input: CreateUserInput) {
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await prisma.user.create({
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
    return toDetail(user);
  } catch (err) {
    rethrowTaken(err);
  }
}

type Target = { id: string; username: string; role: string; isActive: boolean };

/**
 * Safety rules (D-040), run under the users lock: an admin never removes themselves, and the last
 * active admin is never deactivated, demoted or deleted.
 */
async function assertMayRemoveAdmin(tx: Prisma.TransactionClient, actorId: string, target: Target) {
  if (target.id === actorId) {
    throw new AppError(
      409,
      'SELF_CHANGE',
      'You cannot deactivate, demote or delete your own account',
    );
  }
  if (
    target.role === 'ADMIN' &&
    target.isActive &&
    (await countOtherActiveAdmins(tx, target.id)) === 0
  ) {
    throw new AppError(409, 'LAST_ADMIN', 'At least one active administrator must remain');
  }
}

async function findTarget(tx: Prisma.TransactionClient, id: string): Promise<Target> {
  const target = await tx.user.findFirst({
    where: { id, ...staffOnly },
    select: { id: true, username: true, role: true, isActive: true },
  });
  if (!target) throw AppError.notFound('User not found');
  return target;
}

export async function update(actorId: string, id: string, input: UpdateUserInput) {
  try {
    const user = await prisma.$transaction(async (tx) => {
      await lockUsers(tx);
      const target = await findTarget(tx, id);
      const deactivates = input.isActive === false && target.isActive;
      const demotes = input.role !== undefined && input.role !== 'ADMIN' && target.role === 'ADMIN';
      if (deactivates || demotes) await assertMayRemoveAdmin(tx, actorId, target);

      // A new username signs the person out everywhere, like a deactivation (D-041).
      const renamed = input.username !== undefined && input.username !== target.username;
      const updated = await tx.user.update({ where: { id }, data: input, select: detailSelect });
      if (deactivates || renamed) await tx.session.deleteMany({ where: { userId: id } });
      return updated;
    });
    return toDetail(user);
  } catch (err) {
    rethrowTaken(err);
  }
}

/** Sets a temporary password, forces a change at next login and ends the user's sessions. */
export async function resetPassword(actorId: string, id: string, password: string) {
  if (id === actorId) {
    throw new AppError(409, 'SELF_CHANGE', 'Change your own password from your account page');
  }
  const passwordHash = await hashPassword(password);
  const user = await prisma.$transaction(async (tx) => {
    await findTarget(tx, id);
    const updated = await tx.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: true },
      select: detailSelect,
    });
    await tx.session.deleteMany({ where: { userId: id } });
    return updated;
  });
  return toDetail(user);
}

/** Hard delete, only for an account with no history (orders, status changes, stock movements). */
export async function remove(actorId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    await lockUsers(tx);
    const target = await findTarget(tx, id);
    await assertMayRemoveAdmin(tx, actorId, target);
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

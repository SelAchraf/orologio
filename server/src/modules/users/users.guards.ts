import type { Prisma } from '../../generated/prisma/client.js';

/** Advisory lock key that serialises admin-account changes, so two admins cannot remove each other. */
export const USERS_LOCK_KEY = 7_040_001;

/** Takes the users lock for the rest of the transaction. */
export async function lockUsers(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${USERS_LOCK_KEY})`);
}

/** Active admins other than `excludeId`. Kept apart so tests can simulate the two-admin race. */
export function countOtherActiveAdmins(
  tx: Prisma.TransactionClient,
  excludeId: string,
): Promise<number> {
  return tx.user.count({ where: { role: 'ADMIN', isActive: true, NOT: { id: excludeId } } });
}

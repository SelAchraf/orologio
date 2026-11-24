import type { Prisma } from '../../generated/prisma/client.js';

/**
 * Advisory lock key that serialises account changes (D-040, D-042): the actor's role and the
 * target are read under it, so a decision is never made on a role that is changing at that moment.
 */
export const USERS_LOCK_KEY = 7_040_001;

/** Takes the users lock for the rest of the transaction. */
export async function lockUsers(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${USERS_LOCK_KEY})`);
}

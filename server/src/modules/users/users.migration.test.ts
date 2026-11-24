import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { prisma } from '../../lib/prisma.js';

/** The D-042 data step, run as written in the migration file. */
const PROMOTE_SQL = readFileSync(
  new URL(
    '../../../prisma/migrations/20261124170100_promote_first_super_admin/migration.sql',
    import.meta.url,
  ),
  'utf8',
);

/** Thrown to roll the transaction back: the test never leaves a change behind. */
class Rollback extends Error {}

/**
 * Runs `check` in a transaction that is always rolled back. Inside it, every existing super admin
 * is turned back into an admin, so the database looks as it did before the migration.
 */
async function beforeMigration(check: (tx: typeof prisma) => Promise<void>) {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.user.updateMany({ where: { role: 'SUPER_ADMIN' }, data: { role: 'ADMIN' } });
      await check(tx as typeof prisma);
      throw new Rollback();
    }),
  ).rejects.toBeInstanceOf(Rollback);
}

/** An account dated long before any real one, so it sorts first by createdAt. */
function account(tx: typeof prisma, name: string, createdAt: string, isActive = true) {
  return tx.user.create({
    data: {
      username: `mig-${name}`,
      fullName: name,
      phone: `pending-mig-${name}`,
      passwordHash: 'x',
      role: 'ADMIN',
      isActive,
      createdAt: new Date(createdAt),
    },
  });
}

describe('migration 20261124170100_promote_first_super_admin (D-042)', () => {
  it('promotes the oldest active admin when there is no super admin, once', async () => {
    await beforeMigration(async (tx) => {
      const inactive = await account(tx, 'inactive', '1990-01-01', false);
      const oldest = await account(tx, 'oldest', '1991-01-01');
      const newer = await account(tx, 'newer', '1992-01-01');

      expect(await tx.$executeRawUnsafe(PROMOTE_SQL)).toBe(1);
      const roles = await tx.user.findMany({
        where: { id: { in: [inactive.id, oldest.id, newer.id] } },
        select: { id: true, role: true },
      });
      expect(Object.fromEntries(roles.map((u) => [u.id, u.role]))).toEqual({
        [inactive.id]: 'ADMIN',
        [oldest.id]: 'SUPER_ADMIN',
        [newer.id]: 'ADMIN',
      });
      expect(await tx.user.count({ where: { role: 'SUPER_ADMIN' } })).toBe(1);

      // Run again (or with a super admin already present): nothing changes.
      expect(await tx.$executeRawUnsafe(PROMOTE_SQL)).toBe(0);
    });
  });
});

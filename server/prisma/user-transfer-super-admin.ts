/**
 * Owner recovery only (D-042): moves the SUPER_ADMIN role to another active staff account; the
 * former super admin becomes ADMIN. Both users' sessions end.
 * Run: pnpm --filter server user:transfer-super-admin -- <fromUsername> <toUsername>
 */
import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';
import { transferSuperAdmin } from '../src/modules/users/users.recovery.js';

const [from, to] = process.argv.slice(2).filter((arg) => arg !== '--');
if (!from || !to) {
  console.error(
    'Usage: pnpm --filter server user:transfer-super-admin -- <fromUsername> <toUsername>',
  );
  process.exit(1);
}

try {
  await transferSuperAdmin(from, to);
  console.log(`${to} is now the super admin; ${from} is now an admin. Both were signed out.`);
} catch (err) {
  console.error(err instanceof Error ? err.message : 'Transfer failed.');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

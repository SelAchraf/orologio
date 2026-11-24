/**
 * Owner recovery only (D-042): gives the super admin a new random temporary password, printed once
 * here and nowhere else, forces a change at the next sign-in and ends all their sessions.
 * Run: pnpm --filter server user:reset-super-admin-password -- <username>
 */
import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';
import { resetSuperAdminPassword } from '../src/modules/users/users.recovery.js';

const [username] = process.argv.slice(2).filter((arg) => arg !== '--');
if (!username) {
  console.error('Usage: pnpm --filter server user:reset-super-admin-password -- <username>');
  process.exit(1);
}

try {
  const password = await resetSuperAdminPassword(username);
  console.log(`Temporary password for ${username} (shown once, not stored anywhere):`);
  console.log(`\n  ${password}\n`);
  console.log('They must choose a new password at their next sign-in. All their sessions ended.');
} catch (err) {
  console.error(err instanceof Error ? err.message : 'Reset failed.');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

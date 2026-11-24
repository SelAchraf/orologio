import { randomBytes } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/password.js';
import { lockUsers } from './users.guards.js';

/**
 * Owner recovery outside the web app (D-042, amended 2026-11-24). Used only by the CLI scripts
 * `user:reset-super-admin-password` and `user:transfer-super-admin`; there is no HTTP route.
 * Errors are plain `Error`s whose message the script prints.
 */

/** 24 URL-safe characters (144 random bits): well above the 12-character password policy. */
function temporaryPassword(): string {
  return randomBytes(18).toString('base64url');
}

/**
 * Gives the super admin `username` a new random temporary password, which they must change at
 * their next sign-in, and ends all their sessions. Returns the password so the script can print
 * it once; nothing stores or logs it.
 */
export async function resetSuperAdminPassword(username: string): Promise<string> {
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    await lockUsers(tx);
    const user = await tx.user.findUnique({
      where: { username: username.trim().toLowerCase() },
      select: { id: true, role: true },
    });
    if (!user) throw new Error(`No user named "${username}".`);
    if (user.role !== 'SUPER_ADMIN') throw new Error(`"${username}" is not the super admin.`);
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: true },
    });
    await tx.session.deleteMany({ where: { userId: user.id } });
  });
  return password;
}

/**
 * Moves the SUPER_ADMIN role from `fromUsername` to the active staff account `toUsername`; the
 * former super admin becomes ADMIN. One transaction under the users advisory lock, so exactly one
 * super admin exists before and after. Both users' sessions end.
 */
export async function transferSuperAdmin(fromUsername: string, toUsername: string): Promise<void> {
  const from = fromUsername.trim().toLowerCase();
  const to = toUsername.trim().toLowerCase();
  if (from === to) throw new Error('The two usernames are the same.');
  await prisma.$transaction(async (tx) => {
    await lockUsers(tx);
    const [source, target] = await Promise.all(
      [from, to].map((username) =>
        tx.user.findUnique({
          where: { username },
          select: { id: true, role: true, isActive: true },
        }),
      ),
    );
    if (!source || source.role !== 'SUPER_ADMIN') {
      throw new Error(`"${fromUsername}" is not the super admin.`);
    }
    if (!target) throw new Error(`No user named "${toUsername}".`);
    if (!target.isActive) throw new Error(`"${toUsername}" is deactivated.`);
    if (target.role !== 'ADMIN' && target.role !== 'SELLER') {
      throw new Error(`"${toUsername}" is not a staff account.`);
    }
    await tx.user.update({ where: { id: source.id }, data: { role: 'ADMIN' } });
    await tx.user.update({ where: { id: target.id }, data: { role: 'SUPER_ADMIN' } });
    await tx.session.deleteMany({ where: { userId: { in: [source.id, target.id] } } });
  });
}

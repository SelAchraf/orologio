import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import type { UserRole } from '../generated/prisma/enums.js';

export const TEST_PASSWORD = 'correct-horse-battery-staple';

/** Creates (or replaces) a user for tests. Emails should be unique per test file. */
export async function createTestUser(
  email: string,
  options: { role?: UserRole; isActive?: boolean; password?: string } = {},
) {
  await prisma.user.deleteMany({ where: { email } });
  return prisma.user.create({
    data: {
      email,
      fullName: 'Test User',
      passwordHash: await hashPassword(options.password ?? TEST_PASSWORD),
      role: options.role ?? 'ADMIN',
      isActive: options.isActive ?? true,
    },
  });
}

export async function deleteTestUsers(...emails: string[]) {
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
}

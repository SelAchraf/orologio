import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import type { UserRole } from '../generated/prisma/enums.js';
import { createSession } from '../modules/auth/auth.service.js';
import { SESSION_COOKIE } from '../middleware/auth.js';

export const TEST_PASSWORD = 'correct-horse-battery-staple';

/** Creates (or replaces) a user for tests. Emails should be unique per test file. */
export async function createTestUser(
  email: string,
  options: {
    role?: UserRole;
    isActive?: boolean;
    password?: string;
    mustChangePassword?: boolean;
  } = {},
) {
  await prisma.user.deleteMany({ where: { email } });
  return prisma.user.create({
    data: {
      email,
      fullName: 'Test User',
      passwordHash: await hashPassword(options.password ?? TEST_PASSWORD),
      role: options.role ?? 'ADMIN',
      isActive: options.isActive ?? true,
      mustChangePassword: options.mustChangePassword ?? false,
    },
  });
}

export async function deleteTestUsers(...emails: string[]) {
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
}

/**
 * Opens a session straight in the database and returns its Cookie header value. Tests that need
 * many sessions use this instead of the login endpoint, which is rate-limited to 10 per IP.
 */
export async function testSessionCookie(userId: string): Promise<string> {
  const { token } = await createSession(userId);
  return `${SESSION_COOKIE}=${token}`;
}

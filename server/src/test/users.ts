import { createHash } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import type { UserRole } from '../generated/prisma/enums.js';
import { createSession } from '../modules/auth/auth.service.js';
import { SESSION_COOKIE } from '../middleware/auth.js';

export const TEST_PASSWORD = 'correct-horse-battery-staple';

/** Username a test user gets: the part of its email before "@" (test emails are unique per file). */
export function testUsername(email: string): string {
  return email.split('@')[0]!.toLowerCase();
}

/** A valid, stable Algerian mobile number derived from the email, so test users never share one. */
export function testPhone(email: string): string {
  const digits = BigInt(`0x${createHash('sha256').update(email).digest('hex').slice(0, 15)}`);
  return `05${(digits % 100_000_000n).toString().padStart(8, '0')}`;
}

/**
 * Creates (or replaces) a user for tests, keyed by email. Emails should be unique per test file;
 * the username and phone are derived from it (`testUsername`, `testPhone`).
 */
export async function createTestUser(
  email: string,
  options: {
    role?: UserRole;
    isActive?: boolean;
    password?: string;
    mustChangePassword?: boolean;
  } = {},
) {
  const username = testUsername(email);
  const phone = testPhone(email);
  await prisma.user.deleteMany({ where: { OR: [{ email }, { username }, { phone }] } });
  return prisma.user.create({
    data: {
      email,
      username,
      phone,
      fullName: 'Test User',
      passwordHash: await hashPassword(options.password ?? TEST_PASSWORD),
      role: options.role ?? 'ADMIN',
      isActive: options.isActive ?? true,
      mustChangePassword: options.mustChangePassword ?? false,
    },
  });
}

/** Deletes test users by email, or by the username derived from it (an email may have been cleared). */
export async function deleteTestUsers(...emails: string[]) {
  await prisma.user.deleteMany({
    where: { OR: [{ email: { in: emails } }, { username: { in: emails.map(testUsername) } }] },
  });
}

/**
 * Opens a session straight in the database and returns its Cookie header value. Tests that need
 * many sessions use this instead of the login endpoint, which is rate-limited to 10 per IP.
 */
export async function testSessionCookie(userId: string): Promise<string> {
  const { token } = await createSession(userId);
  return `${SESSION_COOKIE}=${token}`;
}

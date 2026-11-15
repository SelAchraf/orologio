import { createHash, randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import type { UserRole } from '../../generated/prisma/enums.js';

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface SessionContext {
  ipAddress?: string | undefined;
  userAgent?: string | undefined;
}

const userSelect = { id: true, fullName: true, email: true, role: true } as const;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Verifies credentials and opens a session. Returns the raw token for the cookie; only its hash is stored. */
export async function login(
  email: string,
  password: string,
  context: SessionContext,
): Promise<{ token: string; expiresAt: Date; user: SessionUser }> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...userSelect, passwordHash: true, isActive: true },
  });

  // Always run a verification to keep timing similar for unknown and known emails.
  const valid = await verifyPassword(user?.passwordHash ?? (await dummyHash), password);
  if (!user || !valid || !user.isActive) {
    throw AppError.unauthorized('Invalid email or password');
  }

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt,
      ipAddress: context.ipAddress ?? null,
      userAgent: context.userAgent?.slice(0, 512) ?? null,
    },
  });

  const { passwordHash: _hash, isActive: _active, ...publicUser } = user;
  return { token, expiresAt, user: publicUser };
}

/** Resolves a cookie token to its user, or null when missing, expired, or the user is disabled. */
export async function getSessionUser(token: string): Promise<SessionUser | null> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { ...userSelect, isActive: true } } },
  });

  if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
    return null;
  }

  // Touch at most once a minute to avoid a write per request.
  if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
    await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }

  const { isActive: _active, ...user } = session.user;
  return user;
}

export async function logout(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function deleteExpiredSessions(): Promise<number> {
  const result = await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  return result.count;
}

// Hash of a random value so unknown emails cost the same verification time as wrong passwords.
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

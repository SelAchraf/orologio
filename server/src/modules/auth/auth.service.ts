import { createHash, randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import type { UserRole } from '../../generated/prisma/enums.js';
import { isPhoneMissing, rethrowTaken } from '../users/users.errors.js';
import { lockUsers } from '../users/users.guards.js';
import { roleNotAllowed } from '../users/users.permissions.js';
import type { UpdateMeInput } from './auth.schemas.js';

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  /** Contact only (D-041); null when not given. */
  email: string | null;
  role: UserRole;
  /** True until the person replaces a password set by an admin (D-040). */
  mustChangePassword: boolean;
  /** True while the phone is a `pending-` placeholder from the D-041 migration. */
  phoneMissing: boolean;
}

export interface SessionContext {
  ipAddress?: string | undefined;
  userAgent?: string | undefined;
}

export const userSelect = {
  id: true,
  username: true,
  fullName: true,
  phone: true,
  email: true,
  role: true,
  mustChangePassword: true,
} as const;

type SelectedUser = Omit<SessionUser, 'phoneMissing'>;

export function toSessionUser(user: SelectedUser): SessionUser {
  return { ...user, phoneMissing: isPhoneMissing(user.phone) };
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Verifies credentials and opens a session. Returns the raw token for the cookie; only its hash is stored. */
export async function login(
  username: string,
  password: string,
  context: SessionContext,
): Promise<{ token: string; expiresAt: Date; user: SessionUser }> {
  const user = await prisma.user.findUnique({
    where: { username },
    select: { ...userSelect, passwordHash: true, isActive: true },
  });

  // Always run a verification to keep timing similar for unknown and known usernames.
  const valid = await verifyPassword(user?.passwordHash ?? (await dummyHash), password);
  if (!user || !valid || !user.isActive) {
    throw AppError.unauthorized('Invalid username or password');
  }

  const { token, expiresAt } = await createSession(user.id, context);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  const { passwordHash: _hash, isActive: _active, ...publicUser } = user;
  return { token, expiresAt, user: toSessionUser(publicUser) };
}

/** Opens a session for a user. Returns the raw token for the cookie; only its hash is stored. */
export async function createSession(
  userId: string,
  context: SessionContext = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt,
      ipAddress: context.ipAddress ?? null,
      userAgent: context.userAgent?.slice(0, 512) ?? null,
    },
  });
  return { token, expiresAt };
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
  return toSessionUser(user);
}

export async function logout(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/** The signed-in user's own name, phone and contact email (D-041); 409 when the phone or email is taken. */
export async function updateProfile(userId: string, input: UpdateMeInput): Promise<SessionUser> {
  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: input,
      select: userSelect,
    });
    return toSessionUser(user);
  } catch (err) {
    rethrowTaken(err);
  }
}

/**
 * Self-service password change (D-040): checks the current password, stores the new one, clears
 * `mustChangePassword` and ends every other session of the user, keeping the one in use.
 */
export async function changePassword(
  userId: string,
  currentToken: string,
  currentPassword: string,
  newPassword: string,
): Promise<SessionUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) {
    throw new AppError(401, 'INVALID_CURRENT_PASSWORD', 'The current password is incorrect');
  }
  if (newPassword === currentPassword) {
    throw new AppError(400, 'SAME_PASSWORD', 'The new password must differ from the current one');
  }
  const passwordHash = await hashPassword(newPassword);
  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: false },
      select: userSelect,
    }),
    prisma.session.deleteMany({
      where: { userId, NOT: { tokenHash: hashToken(currentToken) } },
    }),
  ]);
  return toSessionUser(updated);
}

/**
 * The super admin changes their own username (D-042, amended 2026-11-24): role re-read under the
 * users lock, current password checked (401 INVALID_CURRENT_PASSWORD), 409 USERNAME_TAKEN on a
 * duplicate. A new username ends every other session of the user, keeping the one in use.
 */
export async function changeOwnUsername(
  userId: string,
  currentToken: string,
  currentPassword: string,
  username: string,
): Promise<SessionUser> {
  try {
    return await prisma.$transaction(async (tx) => {
      await lockUsers(tx);
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { role: true, username: true, passwordHash: true },
      });
      if (!user || user.role !== 'SUPER_ADMIN') throw roleNotAllowed();
      if (!(await verifyPassword(user.passwordHash, currentPassword))) {
        throw new AppError(401, 'INVALID_CURRENT_PASSWORD', 'The current password is incorrect');
      }
      const updated = await tx.user.update({
        where: { id: userId },
        data: { username },
        select: userSelect,
      });
      if (username !== user.username) {
        await tx.session.deleteMany({
          where: { userId, NOT: { tokenHash: hashToken(currentToken) } },
        });
      }
      return toSessionUser(updated);
    });
  } catch (err) {
    rethrowTaken(err);
  }
}

export async function deleteExpiredSessions(): Promise<number> {
  const result = await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  return result.count;
}

// Hash of a random value so unknown usernames cost the same verification time as wrong passwords.
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../lib/prisma.js';
import { verifyPassword } from '../../lib/password.js';
import {
  createTestUser,
  deleteTestUsers,
  testSessionCookie,
  testUsername,
} from '../../test/users.js';
import { resetSuperAdminPassword, transferSuperAdmin } from './users.recovery.js';

// The logic behind the owner recovery scripts (D-042): user:reset-super-admin-password and
// user:transfer-super-admin.
const OWNER = 'recovery-owner@test.local';
const ADMIN = 'recovery-admin@test.local';
const OFF = 'recovery-off@test.local';
const ALL = [OWNER, ADMIN, OFF];

let ownerId: string;
let adminId: string;
let offId: string;

beforeEach(async () => {
  ownerId = (await createTestUser(OWNER, { role: 'SUPER_ADMIN' })).id;
  adminId = (await createTestUser(ADMIN)).id;
  offId = (await createTestUser(OFF, { isActive: false })).id;
});

afterAll(() => deleteTestUsers(...ALL));

const roles = async () =>
  Object.fromEntries(
    (
      await prisma.user.findMany({
        where: { id: { in: [ownerId, adminId, offId] } },
        select: { id: true, role: true },
      })
    ).map((u) => [u.id, u.role]),
  );

describe('resetSuperAdminPassword', () => {
  it('sets a strong temporary password, forces a change and ends every session', async () => {
    await testSessionCookie(ownerId);
    await testSessionCookie(ownerId);

    const password = await resetSuperAdminPassword(` ${testUsername(OWNER).toUpperCase()} `);
    expect(password.length).toBeGreaterThanOrEqual(24);

    const owner = await prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    expect(owner.mustChangePassword).toBe(true);
    expect(await verifyPassword(owner.passwordHash, password)).toBe(true);
    expect(await prisma.session.count({ where: { userId: ownerId } })).toBe(0);
  });

  it('refuses a user who is not the super admin, and an unknown one', async () => {
    await testSessionCookie(adminId);
    await expect(resetSuperAdminPassword(testUsername(ADMIN))).rejects.toThrow(
      /not the super admin/,
    );
    await expect(resetSuperAdminPassword('recovery-nobody')).rejects.toThrow(/No user/);
    const admin = await prisma.user.findUniqueOrThrow({ where: { id: adminId } });
    expect(admin.mustChangePassword).toBe(false);
    expect(await prisma.session.count({ where: { userId: adminId } })).toBe(1);
  });
});

describe('transferSuperAdmin', () => {
  it('moves the role: the target becomes super admin, the old one admin, both signed out', async () => {
    await testSessionCookie(ownerId);
    await testSessionCookie(adminId);

    await transferSuperAdmin(testUsername(OWNER), testUsername(ADMIN));

    expect(await roles()).toEqual({
      [ownerId]: 'ADMIN',
      [adminId]: 'SUPER_ADMIN',
      [offId]: 'ADMIN',
    });
    expect(await prisma.session.count({ where: { userId: { in: [ownerId, adminId] } } })).toBe(0);
  });

  it('refuses an inactive or unknown target, and a source that is not the super admin', async () => {
    const before = await roles();
    await expect(transferSuperAdmin(testUsername(OWNER), testUsername(OFF))).rejects.toThrow(
      /deactivated/,
    );
    await expect(transferSuperAdmin(testUsername(OWNER), 'recovery-nobody')).rejects.toThrow(
      /No user/,
    );
    await expect(transferSuperAdmin(testUsername(ADMIN), testUsername(OWNER))).rejects.toThrow(
      /not the super admin/,
    );
    await expect(transferSuperAdmin(testUsername(OWNER), testUsername(OWNER))).rejects.toThrow(
      /same/,
    );
    // Nothing moved: still exactly one super admin among them.
    expect(await roles()).toEqual(before);
    expect(Object.values(before).filter((r) => r === 'SUPER_ADMIN')).toHaveLength(1);
  });
});

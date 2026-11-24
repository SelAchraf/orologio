import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import {
  createTestUser,
  deleteTestUsers,
  TEST_PASSWORD,
  testPhone,
  testSessionCookie,
  testUsername,
} from '../../test/users.js';

const ADMIN = 'auth-admin@test.local';
const DISABLED = 'auth-disabled@test.local';
const SELF = 'auth-self@test.local';
const OWNER = 'auth-owner@test.local';
const PASSWORD = '/api/v1/admin/auth/password';
const LOGIN = '/api/v1/admin/auth/login';
const ME = '/api/v1/admin/auth/me';
const LOGOUT = '/api/v1/admin/auth/logout';

const app = createApp();

/** Logs in with a username (D-041). The login limiter allows 10 per file: keep the calls few. */
async function loginAs(username: string, password = TEST_PASSWORD) {
  const res = await request(app).post(LOGIN).send({ username, password });
  const cookie = (res.headers['set-cookie'] as unknown as string[] | undefined)?.[0] ?? '';
  return { res, cookie };
}

let adminId: string;

beforeAll(async () => {
  adminId = (await createTestUser(ADMIN)).id;
  await createTestUser(DISABLED, { isActive: false });
});

afterAll(async () => {
  await deleteTestUsers(ADMIN, DISABLED, SELF, OWNER);
});

describe('admin auth', () => {
  it('logs in by username, case-insensitively, and sets a hardened cookie', async () => {
    const { res, cookie } = await loginAs('  Auth-ADMIN ');
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      username: 'auth-admin',
      fullName: 'Test User',
      phone: testPhone(ADMIN),
      email: ADMIN,
      role: 'ADMIN',
      mustChangePassword: false,
      phoneMissing: false,
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(cookie).toMatch(/orologio_admin_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/v1\/admin/);
  });

  it('records the last login date', async () => {
    const before = Date.now();
    await loginAs(testUsername(ADMIN));
    const user = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN } });
    expect(user.lastLoginAt?.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('rejects a wrong password, an unknown user, a disabled account and an email alike', async () => {
    for (const [username, password] of [
      [testUsername(ADMIN), 'wrong-password-value'],
      ['nobody', TEST_PASSWORD],
      [testUsername(DISABLED), TEST_PASSWORD],
      // Login by email is no longer accepted (D-041), even with the right password.
      [ADMIN, TEST_PASSWORD],
    ]) {
      const { res } = await loginAs(username!, password!);
      expect(res.status, username).toBe(401);
      expect(res.body.error).toEqual({
        code: 'UNAUTHORIZED',
        message: 'Invalid username or password',
      });
    }
  });

  it('validates the login body', async () => {
    const res = await request(app).post(LOGIN).send({ username: '', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns the current user with a session cookie and 401 without', async () => {
    const cookie = await testSessionCookie(adminId);
    const withCookie = await request(app).get(ME).set('Cookie', cookie);
    expect(withCookie.status).toBe(200);
    expect(withCookie.body.user).toMatchObject({
      username: testUsername(ADMIN),
      fullName: 'Test User',
      phone: testPhone(ADMIN),
      email: ADMIN,
      role: 'ADMIN',
      mustChangePassword: false,
      phoneMissing: false,
    });

    const without = await request(app).get(ME);
    expect(without.status).toBe(401);

    const bogus = await request(app).get(ME).set('Cookie', 'orologio_admin_session=bogus');
    expect(bogus.status).toBe(401);
    expect(bogus.headers['set-cookie']?.[0]).toMatch(/orologio_admin_session=;/);
  });

  it('blocks state-changing requests without a trusted Origin (CSRF)', async () => {
    const cookie = await testSessionCookie(adminId);
    const noOrigin = await request(app).post(LOGOUT).set('Cookie', cookie);
    expect(noOrigin.status).toBe(403);

    const badOrigin = await request(app)
      .post(LOGOUT)
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example');
    expect(badOrigin.status).toBe(403);
  });

  it('logs out, deleting the session server-side', async () => {
    const cookie = await testSessionCookie(adminId);
    const res = await request(app)
      .post(LOGOUT)
      .set('Cookie', cookie)
      .set('Origin', env.CLIENT_ORIGIN);
    expect(res.status).toBe(204);

    const after = await request(app).get(ME).set('Cookie', cookie);
    expect(after.status).toBe(401);
  });

  it('rejects an expired session', async () => {
    const cookie = await testSessionCookie(adminId);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN } });
    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const res = await request(app).get(ME).set('Cookie', cookie);
    expect(res.status).toBe(401);
  });
});

describe('own account (D-040)', () => {
  const NEW_PASSWORD = 'a-brand-new-password';
  let userId: string;

  beforeAll(async () => {
    userId = (await createTestUser(SELF, { role: 'SELLER' })).id;
  });

  const send = (req: request.Test, cookie: string) =>
    req.set('Cookie', cookie).set('Origin', env.CLIENT_ORIGIN);

  it('changes the display name', async () => {
    const cookie = await testSessionCookie(userId);
    const res = await send(request(app).patch(ME), cookie).send({ fullName: '  Karim S.  ' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ fullName: 'Karim S.', email: SELF, role: 'SELLER' });

    const empty = await send(request(app).patch(ME), cookie).send({ fullName: '   ' });
    expect(empty.status).toBe(400);
    expect((await request(app).patch(ME).send({ fullName: 'A' })).status).toBe(401);
  });

  it('edits phone and email, but never the username or the role', async () => {
    const cookie = await testSessionCookie(userId);
    // A derived number, written in the international form with spaces.
    const local = testPhone('auth-self-phone');
    const res = await send(request(app).patch(ME), cookie).send({
      phone: `+213 ${local.slice(1, 2)} ${local.slice(2, 4)} ${local.slice(4, 6)} ${local.slice(6)}`,
      email: '  Karim@Shop.TEST ',
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ phone: local, email: 'karim@shop.test' });

    const cleared = await send(request(app).patch(ME), cookie).send({ email: null });
    expect(cleared.body.user.email).toBeNull();
    const blank = await send(request(app).patch(ME), cookie).send({ email: '' });
    expect(blank.body.user.email).toBeNull();

    for (const body of [
      { phone: '12345' },
      { email: 'not-an-email' },
      { role: 'ADMIN' },
      { username: 'new-name' },
      {},
    ]) {
      const bad = await send(request(app).patch(ME), cookie).send(body);
      expect(bad.status, JSON.stringify(body)).toBe(400);
    }

    const phoneTaken = await send(request(app).patch(ME), cookie).send({ phone: testPhone(ADMIN) });
    expect(phoneTaken.status).toBe(409);
    expect(phoneTaken.body.error.code).toBe('PHONE_TAKEN');
    const emailTaken = await send(request(app).patch(ME), cookie).send({ email: ADMIN });
    expect(emailTaken.status).toBe(409);
    expect(emailTaken.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('reports a placeholder phone until the user enters one', async () => {
    await prisma.user.update({ where: { id: userId }, data: { phone: `pending-${userId}` } });
    const cookie = await testSessionCookie(userId);
    const me = await request(app).get(ME).set('Cookie', cookie);
    expect(me.body.user.phoneMissing).toBe(true);

    const phone = testPhone('auth-self-phone-2');
    const res = await send(request(app).patch(ME), cookie).send({ phone });
    expect(res.body.user).toMatchObject({ phone, phoneMissing: false });
  });

  it('refuses a wrong current password, a short one and the same one', async () => {
    const cookie = await testSessionCookie(userId);
    const wrong = await send(request(app).post(PASSWORD), cookie).send({
      currentPassword: 'not-the-password',
      newPassword: NEW_PASSWORD,
    });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CURRENT_PASSWORD');

    const short = await send(request(app).post(PASSWORD), cookie).send({
      currentPassword: TEST_PASSWORD,
      newPassword: 'short',
    });
    expect(short.status).toBe(400);

    const same = await send(request(app).post(PASSWORD), cookie).send({
      currentPassword: TEST_PASSWORD,
      newPassword: TEST_PASSWORD,
    });
    expect(same.status).toBe(400);
    expect(same.body.error.code).toBe('SAME_PASSWORD');
  });

  it('changes the password, keeps this session and ends the others', async () => {
    await prisma.user.update({ where: { id: userId }, data: { mustChangePassword: true } });
    const current = await testSessionCookie(userId);
    const other = await testSessionCookie(userId);

    const res = await send(request(app).post(PASSWORD), current).send({
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(res.status).toBe(200);
    expect(res.body.user.mustChangePassword).toBe(false);

    expect((await request(app).get(ME).set('Cookie', current)).status).toBe(200);
    expect((await request(app).get(ME).set('Cookie', other)).status).toBe(401);
    expect(await prisma.session.count({ where: { userId } })).toBe(1);

    const { res: oldLogin } = await loginAs(testUsername(SELF), TEST_PASSWORD);
    expect(oldLogin.status).toBe(401);
    const { res: newLogin } = await loginAs(testUsername(SELF), NEW_PASSWORD);
    expect(newLogin.status).toBe(200);
  });
});

describe('super admin account (D-042)', () => {
  it('reports its role and changes its own details and password through Mon compte', async () => {
    const owner = await createTestUser(OWNER, { role: 'SUPER_ADMIN' });
    const cookie = await testSessionCookie(owner.id);
    const send = (req: request.Test) => req.set('Cookie', cookie).set('Origin', env.CLIENT_ORIGIN);

    const me = await request(app).get(ME).set('Cookie', cookie);
    expect(me.body.user.role).toBe('SUPER_ADMIN');

    const named = await send(request(app).patch(ME)).send({ fullName: 'Owner' });
    expect(named.body.user).toMatchObject({ fullName: 'Owner', role: 'SUPER_ADMIN' });
    for (const role of ['ADMIN', 'SUPER_ADMIN']) {
      expect((await send(request(app).patch(ME)).send({ role })).status, role).toBe(400);
    }

    const changed = await send(request(app).post(PASSWORD)).send({
      currentPassword: TEST_PASSWORD,
      newPassword: 'the-owner-password-2026',
    });
    expect(changed.status).toBe(200);
  });
});

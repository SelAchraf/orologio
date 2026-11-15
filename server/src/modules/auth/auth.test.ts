import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { createTestUser, deleteTestUsers, TEST_PASSWORD } from '../../test/users.js';

const ADMIN = 'auth-admin@test.local';
const DISABLED = 'auth-disabled@test.local';
const LOGIN = '/api/v1/admin/auth/login';
const ME = '/api/v1/admin/auth/me';
const LOGOUT = '/api/v1/admin/auth/logout';

const app = createApp();

async function loginAs(email: string, password = TEST_PASSWORD) {
  const res = await request(app).post(LOGIN).send({ email, password });
  const cookie = (res.headers['set-cookie'] as unknown as string[] | undefined)?.[0] ?? '';
  return { res, cookie };
}

beforeAll(async () => {
  await createTestUser(ADMIN);
  await createTestUser(DISABLED, { isActive: false });
});

afterAll(async () => {
  await deleteTestUsers(ADMIN, DISABLED);
});

describe('admin auth', () => {
  it('logs in with valid credentials and sets a hardened cookie', async () => {
    const { res, cookie } = await loginAs(ADMIN);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      fullName: 'Test User',
      email: ADMIN,
      role: 'ADMIN',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(cookie).toMatch(/orologio_admin_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/v1\/admin/);
  });

  it('rejects a wrong password, an unknown email, and a disabled account alike', async () => {
    for (const [email, password] of [
      [ADMIN, 'wrong-password-value'],
      ['nobody@test.local', TEST_PASSWORD],
      [DISABLED, TEST_PASSWORD],
    ]) {
      const { res } = await loginAs(email!, password!);
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      });
    }
  });

  it('validates the login body', async () => {
    const res = await request(app).post(LOGIN).send({ email: 'not-an-email', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns the current user with a session cookie and 401 without', async () => {
    const { cookie } = await loginAs(ADMIN);
    const withCookie = await request(app).get(ME).set('Cookie', cookie);
    expect(withCookie.status).toBe(200);
    expect(withCookie.body.user.email).toBe(ADMIN);

    const without = await request(app).get(ME);
    expect(without.status).toBe(401);

    const bogus = await request(app).get(ME).set('Cookie', 'orologio_admin_session=bogus');
    expect(bogus.status).toBe(401);
    expect(bogus.headers['set-cookie']?.[0]).toMatch(/orologio_admin_session=;/);
  });

  it('blocks state-changing requests without a trusted Origin (CSRF)', async () => {
    const { cookie } = await loginAs(ADMIN);
    const noOrigin = await request(app).post(LOGOUT).set('Cookie', cookie);
    expect(noOrigin.status).toBe(403);

    const badOrigin = await request(app)
      .post(LOGOUT)
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example');
    expect(badOrigin.status).toBe(403);
  });

  it('logs out, deleting the session server-side', async () => {
    const { cookie } = await loginAs(ADMIN);
    const res = await request(app)
      .post(LOGOUT)
      .set('Cookie', cookie)
      .set('Origin', env.CLIENT_ORIGIN);
    expect(res.status).toBe(204);

    const after = await request(app).get(ME).set('Cookie', cookie);
    expect(after.status).toBe(401);
  });

  it('rejects an expired session', async () => {
    const { cookie } = await loginAs(ADMIN);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN } });
    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const res = await request(app).get(ME).set('Cookie', cookie);
    expect(res.status).toBe(401);
  });
});

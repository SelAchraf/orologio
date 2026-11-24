import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import {
  createTestUser,
  deleteTestUsers,
  TEST_PASSWORD,
  testSessionCookie,
  testUsername,
} from '../../test/users.js';

// Own file: PATCH /username shares the login limiter (10 per IP), and every call below counts.
const app = createApp();
const API = '/api/v1/admin/auth';
const OWNER = 'username-owner@test.local';
const ADMIN = 'username-admin@test.local';
const SELLER = 'username-seller@test.local';
const NEW_NAME = 'username-owner.renamed';

let ownerId: string;

beforeAll(async () => {
  await deleteTestUsers(OWNER, ADMIN, SELLER);
  await prisma.user.deleteMany({ where: { username: NEW_NAME } });
  ownerId = (await createTestUser(OWNER, { role: 'SUPER_ADMIN' })).id;
  await createTestUser(ADMIN);
  await createTestUser(SELLER, { role: 'SELLER' });
});

afterAll(async () => {
  await deleteTestUsers(OWNER, ADMIN, SELLER);
  await prisma.user.deleteMany({ where: { username: NEW_NAME } });
});

const change = (cookie: string, body: Record<string, unknown>) =>
  request(app)
    .patch(`${API}/username`)
    .set('Cookie', cookie)
    .set('Origin', env.CLIENT_ORIGIN)
    .send(body);

describe('PATCH /admin/auth/username (D-042)', () => {
  it('refuses admins and sellers with ROLE_NOT_ALLOWED', async () => {
    for (const email of [ADMIN, SELLER]) {
      const user = await prisma.user.findUniqueOrThrow({ where: { email } });
      const res = await change(await testSessionCookie(user.id), {
        username: `${testUsername(email)}-x`,
        currentPassword: TEST_PASSWORD,
      });
      expect(res.status, email).toBe(403);
      expect(res.body.error.code).toBe('ROLE_NOT_ALLOWED');
    }
    expect(await prisma.user.count({ where: { username: { endsWith: '-x' } } })).toBe(0);
  });

  it('checks the password, the username rules and duplicates', async () => {
    const cookie = await testSessionCookie(ownerId);
    const wrong = await change(cookie, { username: NEW_NAME, currentPassword: 'not-it' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CURRENT_PASSWORD');

    const invalid = await change(cookie, { username: 'a b', currentPassword: TEST_PASSWORD });
    expect(invalid.status).toBe(400);

    const taken = await change(cookie, {
      username: testUsername(ADMIN).toUpperCase(),
      currentPassword: TEST_PASSWORD,
    });
    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe('USERNAME_TAKEN');

    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    expect(unchanged.username).toBe(testUsername(OWNER));
  });

  it('renames, keeps this session, ends the others; sign-in uses the new name only', async () => {
    const current = await testSessionCookie(ownerId);
    const other = await testSessionCookie(ownerId);

    const res = await change(current, {
      username: `  ${NEW_NAME.toUpperCase()} `,
      currentPassword: TEST_PASSWORD,
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: NEW_NAME, role: 'SUPER_ADMIN' });

    expect((await request(app).get(`${API}/me`).set('Cookie', current)).status).toBe(200);
    expect((await request(app).get(`${API}/me`).set('Cookie', other)).status).toBe(401);
    expect(await prisma.session.count({ where: { userId: ownerId } })).toBe(1);

    const login = (username: string) =>
      request(app).post(`${API}/login`).send({ username, password: TEST_PASSWORD });
    expect((await login(NEW_NAME)).status).toBe(200);
    expect((await login(testUsername(OWNER))).status).toBe(401);
  });
});

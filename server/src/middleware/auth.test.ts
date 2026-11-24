import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { createTestUser, deleteTestUsers, TEST_PASSWORD, testUsername } from '../test/users.js';

const CUSTOMER = 'authz-customer@test.local';
const app = createApp();

beforeAll(async () => {
  await createTestUser(CUSTOMER, { role: 'CUSTOMER' });
});

afterAll(async () => {
  await deleteTestUsers(CUSTOMER);
});

describe('admin authorization', () => {
  it('returns 401 for admin routes without a session', async () => {
    const res = await request(app).get('/api/v1/admin/anything');
    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-admin role on admin routes', async () => {
    const login = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ username: testUsername(CUSTOMER), password: TEST_PASSWORD });
    const cookie = (login.headers['set-cookie'] as unknown as string[])[0]!;
    const res = await request(app).get('/api/v1/admin/anything').set('Cookie', cookie);
    expect(res.status).toBe(403);
  });
});

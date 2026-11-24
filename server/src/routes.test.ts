import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { createTestUser, deleteTestUsers, testSessionCookie } from './test/users.js';
import type { UserRole } from './generated/prisma/enums.js';

const app = createApp();
const API = '/api/v1/admin';

const ACCOUNTS = {
  SUPER_ADMIN: 'routes-super@test.local',
  ADMIN: 'routes-admin@test.local',
  SELLER: 'routes-seller@test.local',
} as const;

/** One readable endpoint per admin area (D-040 matrix in ARCHITECTURE.md). */
const ADMIN_AREAS = [
  '/dashboard',
  '/products',
  '/categories',
  '/brands',
  '/attributes',
  '/inventory',
  '/delivery-rates',
  '/settings',
  '/pages',
  '/faq',
  '/users',
];
const STAFF_AREAS = ['/orders', '/boutique-sales/variants?search=x', '/auth/me'];

const cookies = {} as Record<keyof typeof ACCOUNTS, string>;

beforeAll(async () => {
  for (const [role, email] of Object.entries(ACCOUNTS) as [
    UserRole & keyof typeof ACCOUNTS,
    string,
  ][]) {
    cookies[role] = await testSessionCookie((await createTestUser(email, { role })).id);
  }
});

afterAll(() => deleteTestUsers(...Object.values(ACCOUNTS)));

const get = (path: string, cookie: string) =>
  request(app).get(`${API}${path}`).set('Cookie', cookie);

describe('admin route access by role (D-040, D-042)', () => {
  it.each(['SUPER_ADMIN', 'ADMIN'] as const)('%s reaches every admin area', async (role) => {
    for (const path of [...ADMIN_AREAS, ...STAFF_AREAS]) {
      expect((await get(path, cookies[role])).status, path).toBe(200);
    }
  });

  it('a seller reaches only orders, boutique sales and their own account', async () => {
    for (const path of ADMIN_AREAS) {
      const res = await get(path, cookies.SELLER);
      expect(res.status, path).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
    for (const path of STAFF_AREAS) {
      expect((await get(path, cookies.SELLER)).status, path).toBe(200);
    }
  });
});

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { verifyPassword } from '../../lib/password.js';
import { createTestUser, deleteTestUsers, testPhone, testSessionCookie } from '../../test/users.js';
import * as guards from './users.guards.js';

// The real count by default; one test forces 0 to simulate two admins removing each other at once.
vi.mock('./users.guards.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./users.guards.js')>();
  return { ...actual, countOtherActiveAdmins: vi.fn(actual.countOtherActiveAdmins) };
});

const app = createApp();
const API = '/api/v1/admin';
const USERS = `${API}/users`;
const TEMP_PASSWORD = 'temporary-password-1';

const ADMIN = 'users-admin@test.local';
const OTHER_ADMIN = 'users-admin2@test.local';
const SELLER = 'users-seller@test.local';
const CREATED = 'users-created@test.local';
const FRESH = 'users-fresh@test.local';
const NO_EMAIL = 'users-noemail@test.local';
const ORDER_NUMBER = 'USR-TEST-0001';
const ALL = [ADMIN, OTHER_ADMIN, SELLER, CREATED, FRESH, NO_EMAIL];

function as(cookie: string) {
  const auth = (req: request.Test) => req.set('Cookie', cookie).set('Origin', env.CLIENT_ORIGIN);
  return {
    get: (url: string) => auth(request(app).get(url)),
    post: (url: string) => auth(request(app).post(url)),
    patch: (url: string) => auth(request(app).patch(url)),
    delete: (url: string) => auth(request(app).delete(url)),
  };
}

let adminId: string;
let otherAdminId: string;
let sellerId: string;
let admin: ReturnType<typeof as>;

async function cleanup() {
  await prisma.order.deleteMany({ where: { orderNumber: ORDER_NUMBER } });
  await deleteTestUsers(...ALL);
}

beforeAll(async () => {
  await cleanup();
  adminId = (await createTestUser(ADMIN)).id;
  otherAdminId = (await createTestUser(OTHER_ADMIN)).id;
  sellerId = (await createTestUser(SELLER, { role: 'SELLER' })).id;
  admin = as(await testSessionCookie(adminId));
});

afterAll(cleanup);

describe('access by role', () => {
  it('requires a session', async () => {
    expect((await request(app).get(USERS)).status).toBe(401);
  });

  it('limits a seller to orders and boutique sales', async () => {
    const seller = as(await testSessionCookie(sellerId));
    for (const path of ['/users', '/products', '/settings', '/dashboard', '/inventory']) {
      const res = await seller.get(`${API}${path}`);
      expect(res.status, path).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
    expect((await seller.get(`${API}/orders`)).status).toBe(200);
    expect((await seller.get(`${API}/boutique-sales/variants?search=x`)).status).toBe(200);
  });
});

describe('managing accounts', () => {
  let createdId: string;

  /** A valid create body; tests override fields. */
  const body = (over: Record<string, unknown> = {}) => ({
    username: 'users-fresh',
    fullName: 'X',
    phone: testPhone(FRESH),
    role: 'SELLER',
    password: TEMP_PASSWORD,
    ...over,
  });

  it('creates a seller with every field; the temporary password must be changed', async () => {
    const local = testPhone(CREATED);
    const res = await admin.post(USERS).send({
      username: '  Users-Created ',
      fullName: ' Nadia B. ',
      phone: `+213${local.slice(1)}`,
      email: '  Users-Created@TEST.local ',
      role: 'SELLER',
      password: TEMP_PASSWORD,
    });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      username: 'users-created',
      fullName: 'Nadia B.',
      phone: local,
      phoneMissing: false,
      email: CREATED,
      role: 'SELLER',
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: null,
      hasHistory: false,
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    createdId = res.body.user.id;
  });

  it('makes the email optional and clearable', async () => {
    const res = await admin
      .post(USERS)
      .send(body({ username: 'users-noemail', phone: testPhone(NO_EMAIL) }));
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBeNull();

    const set = await admin.patch(`${USERS}/${res.body.user.id}`).send({ email: NO_EMAIL });
    expect(set.body.user.email).toBe(NO_EMAIL);
    const cleared = await admin.patch(`${USERS}/${res.body.user.id}`).send({ email: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.user.email).toBeNull();
  });

  it('refuses an invalid username, phone or email, a short password and the CUSTOMER role', async () => {
    for (const over of [
      { username: 'ab' },
      { username: 'has space' },
      { username: 'élodie' },
      { username: 'a'.repeat(33) },
      { username: 'name@shop' },
      { phone: '12345' },
      { phone: '0812345678' },
      { email: 'not-an-email' },
      { password: 'short' },
      { role: 'CUSTOMER' },
      { username: undefined },
      { phone: undefined },
    ]) {
      const res = await admin.post(USERS).send(body(over));
      expect(res.status, JSON.stringify(over)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('refuses a taken username, phone or email with its own code', async () => {
    for (const [over, code] of [
      [{ username: 'USERS-CREATED' }, 'USERNAME_TAKEN'],
      [{ phone: testPhone(SELLER) }, 'PHONE_TAKEN'],
      [{ email: 'USERS-CREATED@test.local' }, 'EMAIL_TAKEN'],
    ] as const) {
      const res = await admin.post(USERS).send(body(over));
      expect(res.status, code).toBe(409);
      expect(res.body.error.code).toBe(code);
    }
  });

  it('lists accounts with search, role and status filters, without hashes', async () => {
    const res = await admin.get(`${USERS}?search=users-created`);
    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(1);
    expect(Object.keys(res.body.users[0]).sort()).toEqual(
      [
        'createdAt',
        'email',
        'fullName',
        'id',
        'isActive',
        'lastLoginAt',
        'mustChangePassword',
        'phone',
        'phoneMissing',
        'role',
        'username',
      ].sort(),
    );
    expect(res.body.meta).toMatchObject({ page: 1, total: 1 });

    // The phone matches too, typed with spaces.
    const local = testPhone(CREATED);
    const byPhone = await admin.get(
      `${USERS}?search=${encodeURIComponent(`${local.slice(0, 4)} ${local.slice(4)}`)}`,
    );
    expect(byPhone.body.users.map((u: { id: string }) => u.id)).toEqual([createdId]);

    const sellers = await admin.get(`${USERS}?search=users-&role=SELLER`);
    expect(sellers.body.users.map((u: { username: string }) => u.username).sort()).toEqual([
      'users-created',
      'users-noemail',
      'users-seller',
    ]);

    const inactive = await admin.get(`${USERS}?search=users-&status=inactive`);
    expect(inactive.body.users).toEqual([]);
  });

  it('edits every field, and refuses taken values with their codes', async () => {
    const phone = testPhone('users-created-2');
    const res = await admin.patch(`${USERS}/${createdId}`).send({
      fullName: 'Nadia Bensalem',
      role: 'ADMIN',
      phone,
      username: 'users-created',
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ fullName: 'Nadia Bensalem', role: 'ADMIN', phone });

    const back = await admin.patch(`${USERS}/${createdId}`).send({ role: 'SELLER' });
    expect(back.body.user.role).toBe('SELLER');

    for (const [over, code] of [
      [{ email: SELLER }, 'EMAIL_TAKEN'],
      [{ username: 'users-seller' }, 'USERNAME_TAKEN'],
      [{ phone: testPhone(SELLER) }, 'PHONE_TAKEN'],
    ] as const) {
      const taken = await admin.patch(`${USERS}/${createdId}`).send(over);
      expect(taken.status, code).toBe(409);
      expect(taken.body.error.code).toBe(code);
    }

    expect((await admin.patch(`${USERS}/${createdId}`).send({})).status).toBe(400);
    expect((await admin.patch(`${USERS}/${createdId}`).send({ username: 'x' })).status).toBe(400);
  });

  it('returns 404 for an unknown account', async () => {
    expect((await admin.get(`${USERS}/missing-id`)).status).toBe(404);
  });

  it('deletes an account without history', async () => {
    const fresh = await createTestUser(FRESH, { role: 'SELLER' });
    const res = await admin.delete(`${USERS}/${fresh.id}`);
    expect(res.status).toBe(204);
    expect(await prisma.user.findUnique({ where: { id: fresh.id } })).toBeNull();
  });

  it('refuses to delete an account with history', async () => {
    await prisma.order.create({
      data: {
        orderNumber: ORDER_NUMBER,
        source: 'BOUTIQUE',
        status: 'DELIVERED',
        paymentMethod: 'CASH',
        deliveryType: 'IN_STORE',
        subtotal: 0,
        deliveryFee: 0,
        total: 0,
        createdById: createdId,
      },
    });
    const detail = await admin.get(`${USERS}/${createdId}`);
    expect(detail.body.user.hasHistory).toBe(true);

    const res = await admin.delete(`${USERS}/${createdId}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USER_HAS_HISTORY');
  });
});

describe('sessions and passwords', () => {
  it('keeps a user with a temporary password out until they choose their own', async () => {
    const user = await createTestUser(FRESH, {
      role: 'SELLER',
      mustChangePassword: true,
      password: TEMP_PASSWORD,
    });
    const cookie = await testSessionCookie(user.id);
    const fresh = as(cookie);

    const blocked = await fresh.get(`${API}/orders`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const me = await fresh.get(`${API}/auth/me`);
    expect(me.status).toBe(200);
    expect(me.body.user.mustChangePassword).toBe(true);

    const changed = await fresh
      .post(`${API}/auth/password`)
      .send({ currentPassword: TEMP_PASSWORD, newPassword: 'my-own-password-2026' });
    expect(changed.status).toBe(200);
    expect(changed.body.user.mustChangePassword).toBe(false);

    expect((await fresh.get(`${API}/orders`)).status).toBe(200);
  });

  it('resets a password: new hash, forced change, sessions ended', async () => {
    const seller = as(await testSessionCookie(sellerId));
    expect((await seller.get(`${API}/orders`)).status).toBe(200);

    const res = await admin
      .post(`${USERS}/${sellerId}/password`)
      .send({ password: 'reset-password-2026' });
    expect(res.status).toBe(200);
    expect(res.body.user.mustChangePassword).toBe(true);

    expect((await seller.get(`${API}/orders`)).status).toBe(401);
    expect(await prisma.session.count({ where: { userId: sellerId } })).toBe(0);
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: sellerId } });
    expect(await verifyPassword(stored.passwordHash, 'reset-password-2026')).toBe(true);

    const short = await admin.post(`${USERS}/${sellerId}/password`).send({ password: 'short' });
    expect(short.status).toBe(400);
  });

  it('deactivation ends the user’s sessions', async () => {
    await prisma.user.update({ where: { id: sellerId }, data: { mustChangePassword: false } });
    const seller = as(await testSessionCookie(sellerId));
    expect((await seller.get(`${API}/orders`)).status).toBe(200);

    const res = await admin.patch(`${USERS}/${sellerId}`).send({ isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.user.isActive).toBe(false);
    expect(await prisma.session.count({ where: { userId: sellerId } })).toBe(0);
    expect((await seller.get(`${API}/orders`)).status).toBe(401);

    const inactive = await admin.get(`${USERS}?search=users-seller&status=inactive`);
    expect(inactive.body.users).toHaveLength(1);
  });
});

describe('username changes', () => {
  it('a new username ends that user’s sessions; the same one does not', async () => {
    await prisma.user.update({ where: { id: sellerId }, data: { isActive: true } });
    const seller = as(await testSessionCookie(sellerId));
    expect((await seller.get(`${API}/orders`)).status).toBe(200);

    const same = await admin.patch(`${USERS}/${sellerId}`).send({ username: 'users-seller' });
    expect(same.status).toBe(200);
    expect((await seller.get(`${API}/orders`)).status).toBe(200);

    const renamed = await admin.patch(`${USERS}/${sellerId}`).send({ username: 'users-seller.2' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.user.username).toBe('users-seller.2');
    expect(await prisma.session.count({ where: { userId: sellerId } })).toBe(0);
    expect((await seller.get(`${API}/orders`)).status).toBe(401);
  });
});

describe('safety rules', () => {
  it('an admin cannot deactivate, demote, delete or reset themselves', async () => {
    const attempts = [
      admin.patch(`${USERS}/${adminId}`).send({ isActive: false }),
      admin.patch(`${USERS}/${adminId}`).send({ role: 'SELLER' }),
      admin.delete(`${USERS}/${adminId}`),
      admin.post(`${USERS}/${adminId}/password`).send({ password: TEMP_PASSWORD }),
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SELF_CHANGE');
    }
    const self = await prisma.user.findUniqueOrThrow({ where: { id: adminId } });
    expect(self).toMatchObject({ role: 'ADMIN', isActive: true });

    // Renaming yourself is fine.
    const rename = await admin.patch(`${USERS}/${adminId}`).send({ fullName: 'Test User' });
    expect(rename.status).toBe(200);
  });

  it('the last active admin cannot be deactivated, demoted or deleted', async () => {
    // Simulate the race the advisory lock guards: the acting admin was removed a moment earlier,
    // so the target is the only active admin left.
    vi.mocked(guards.countOtherActiveAdmins).mockResolvedValue(0);
    try {
      for (const res of [
        await admin.patch(`${USERS}/${otherAdminId}`).send({ isActive: false }),
        await admin.patch(`${USERS}/${otherAdminId}`).send({ role: 'SELLER' }),
        await admin.delete(`${USERS}/${otherAdminId}`),
      ]) {
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('LAST_ADMIN');
      }
    } finally {
      vi.mocked(guards.countOtherActiveAdmins).mockReset();
    }
    const other = await prisma.user.findUniqueOrThrow({ where: { id: otherAdminId } });
    expect(other).toMatchObject({ role: 'ADMIN', isActive: true });
  });

  it('another admin can be demoted while active admins remain', async () => {
    const res = await admin.patch(`${USERS}/${otherAdminId}`).send({ role: 'SELLER' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('SELLER');
  });
});

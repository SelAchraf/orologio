import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { verifyPassword } from '../../lib/password.js';
import * as users from './users.service.js';
import { createTestUser, deleteTestUsers, testPhone, testSessionCookie } from '../../test/users.js';

const app = createApp();
const API = '/api/v1/admin';
const USERS = `${API}/users`;
const TEMP_PASSWORD = 'temporary-password-1';

const SUPER = 'users-super@test.local';
const ADMIN = 'users-admin@test.local';
const OTHER_ADMIN = 'users-admin2@test.local';
const SELLER = 'users-seller@test.local';
const CREATED = 'users-created@test.local';
const FRESH = 'users-fresh@test.local';
const NO_EMAIL = 'users-noemail@test.local';
const NEW_ADMIN = 'users-newadmin@test.local';
const ORDER_NUMBER = 'USR-TEST-0001';
const ALL = [SUPER, ADMIN, OTHER_ADMIN, SELLER, CREATED, FRESH, NO_EMAIL, NEW_ADMIN];

function as(cookie: string) {
  const auth = (req: request.Test) => req.set('Cookie', cookie).set('Origin', env.CLIENT_ORIGIN);
  return {
    get: (url: string) => auth(request(app).get(url)),
    post: (url: string) => auth(request(app).post(url)),
    patch: (url: string) => auth(request(app).patch(url)),
    delete: (url: string) => auth(request(app).delete(url)),
  };
}

let superId: string;
let adminId: string;
let otherAdminId: string;
let sellerId: string;
let superAdmin: ReturnType<typeof as>;
let admin: ReturnType<typeof as>;

async function cleanup() {
  await prisma.order.deleteMany({ where: { orderNumber: ORDER_NUMBER } });
  await deleteTestUsers(...ALL);
}

beforeAll(async () => {
  await cleanup();
  superId = (await createTestUser(SUPER, { role: 'SUPER_ADMIN' })).id;
  adminId = (await createTestUser(ADMIN)).id;
  otherAdminId = (await createTestUser(OTHER_ADMIN)).id;
  sellerId = (await createTestUser(SELLER, { role: 'SELLER' })).id;
  superAdmin = as(await testSessionCookie(superId));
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

  it('refuses an invalid username, phone or email, a short password, CUSTOMER and SUPER_ADMIN', async () => {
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
      { role: 'SUPER_ADMIN' },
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
        'canManage',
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
    // Only the super admin may give the ADMIN role (D-042).
    const res = await superAdmin.patch(`${USERS}/${createdId}`).send({
      fullName: 'Nadia Bensalem',
      role: 'ADMIN',
      phone,
      username: 'users-created',
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ fullName: 'Nadia Bensalem', role: 'ADMIN', phone });

    const back = await superAdmin.patch(`${USERS}/${createdId}`).send({ role: 'SELLER' });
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

    // Your own name is fine; your own username is not (D-042: someone who manages you does it).
    const rename = await admin.patch(`${USERS}/${adminId}`).send({ fullName: 'Test User' });
    expect(rename.status).toBe(200);
    const username = await admin.patch(`${USERS}/${adminId}`).send({ username: 'users-admin.me' });
    expect(username.status).toBe(409);
    expect(username.body.error.code).toBe('SELF_CHANGE');
  });

  it('the SUPER_ADMIN role is locked: every role change on it is SUPER_ADMIN_PROTECTED', async () => {
    for (const [actor, role] of [
      [superAdmin, 'ADMIN'],
      [superAdmin, 'SELLER'],
      [admin, 'ADMIN'],
      [admin, 'SELLER'],
    ] as const) {
      const res = await actor.patch(`${USERS}/${superId}`).send({ role, fullName: 'Changed' });
      expect(res.status, role).toBe(409);
      expect(res.body.error.code).toBe('SUPER_ADMIN_PROTECTED');
    }
    // SUPER_ADMIN is never a value the API accepts, even for the account that already has it.
    const same = await superAdmin.patch(`${USERS}/${superId}`).send({ role: 'SUPER_ADMIN' });
    expect(same.status).toBe(400);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: superId } })).toMatchObject({
      role: 'SUPER_ADMIN',
      fullName: 'Test User',
    });
  });

  it('nobody deactivates, demotes, deletes or resets the super admin, itself included', async () => {
    for (const res of [
      await superAdmin.patch(`${USERS}/${superId}`).send({ isActive: false }),
      await superAdmin.patch(`${USERS}/${superId}`).send({ role: 'ADMIN' }),
      await superAdmin.patch(`${USERS}/${superId}`).send({ role: 'SELLER' }),
      await superAdmin.delete(`${USERS}/${superId}`),
      await superAdmin.post(`${USERS}/${superId}/password`).send({ password: TEMP_PASSWORD }),
    ]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SUPER_ADMIN_PROTECTED');
    }
    const self = await prisma.user.findUniqueOrThrow({ where: { id: superId } });
    expect(self).toMatchObject({ role: 'SUPER_ADMIN', isActive: true });

    // Their username goes through Mon compte with the password, never through this endpoint.
    const username = await superAdmin
      .patch(`${USERS}/${superId}`)
      .send({ username: 'users-super.me' });
    expect(username.status).toBe(409);
    expect(username.body.error.code).toBe('SELF_CHANGE');

    // Their own name still changes, and a no-op active flag is accepted.
    const rename = await superAdmin
      .patch(`${USERS}/${superId}`)
      .send({ fullName: 'Owner', isActive: true });
    expect(rename.status).toBe(200);
    expect(rename.body.user).toMatchObject({ role: 'SUPER_ADMIN', canManage: true });
  });
});

describe('who manages whom (D-042)', () => {
  const create = (over: Record<string, unknown>) => ({
    username: 'users-newadmin',
    fullName: 'New Admin',
    phone: testPhone(NEW_ADMIN),
    password: TEMP_PASSWORD,
    ...over,
  });

  it('an admin cannot create an admin', async () => {
    const res = await admin.post(USERS).send(create({ role: 'ADMIN' }));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ROLE_NOT_ALLOWED');
    expect(await prisma.user.count({ where: { username: 'users-newadmin' } })).toBe(0);
  });

  it('the super admin creates, edits, deactivates, resets and deletes an admin', async () => {
    const created = await superAdmin.post(USERS).send(create({ role: 'ADMIN' }));
    expect(created.status).toBe(201);
    expect(created.body.user).toMatchObject({ role: 'ADMIN', canManage: true });
    const id = created.body.user.id as string;

    const edited = await superAdmin.patch(`${USERS}/${id}`).send({ fullName: 'Renamed Admin' });
    expect(edited.body.user.fullName).toBe('Renamed Admin');

    const off = await superAdmin.patch(`${USERS}/${id}`).send({ isActive: false });
    expect(off.body.user.isActive).toBe(false);
    const on = await superAdmin.patch(`${USERS}/${id}`).send({ isActive: true });
    expect(on.body.user.isActive).toBe(true);

    const reset = await superAdmin
      .post(`${USERS}/${id}/password`)
      .send({ password: 'reset-password-2026' });
    expect(reset.status).toBe(200);
    expect(reset.body.user.mustChangePassword).toBe(true);

    const demoted = await superAdmin.patch(`${USERS}/${id}`).send({ role: 'SELLER' });
    expect(demoted.body.user.role).toBe('SELLER');
    const promoted = await superAdmin.patch(`${USERS}/${id}`).send({ role: 'ADMIN' });
    expect(promoted.body.user.role).toBe('ADMIN');

    expect((await superAdmin.delete(`${USERS}/${id}`)).status).toBe(204);
    expect(await prisma.user.findUnique({ where: { id } })).toBeNull();
  });

  it('an admin creates and manages a seller', async () => {
    const created = await admin.post(USERS).send(create({ role: 'SELLER' }));
    expect(created.status).toBe(201);
    expect(created.body.user.canManage).toBe(true);
    const id = created.body.user.id as string;

    expect((await admin.patch(`${USERS}/${id}`).send({ fullName: 'Seller' })).status).toBe(200);
    expect((await admin.patch(`${USERS}/${id}`).send({ isActive: false })).status).toBe(200);
    expect(
      (await admin.post(`${USERS}/${id}/password`).send({ password: 'reset-password-2026' }))
        .status,
    ).toBe(200);

    // …but cannot promote that seller to admin.
    const promote = await admin.patch(`${USERS}/${id}`).send({ role: 'ADMIN' });
    expect(promote.status).toBe(403);
    expect(promote.body.error.code).toBe('ROLE_NOT_ALLOWED');
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).role).toBe('SELLER');

    expect((await admin.delete(`${USERS}/${id}`)).status).toBe(204);
  });

  it('an admin cannot edit, deactivate, demote, reset or delete another admin or the super admin', async () => {
    for (const target of [otherAdminId, superId]) {
      for (const res of [
        await admin.patch(`${USERS}/${target}`).send({ fullName: 'Hijacked' }),
        await admin.patch(`${USERS}/${target}`).send({ isActive: false }),
        // A role change on the super admin is SUPER_ADMIN_PROTECTED (409) instead, tested above.
        ...(target === superId
          ? []
          : [await admin.patch(`${USERS}/${target}`).send({ role: 'SELLER' })]),
        await admin.post(`${USERS}/${target}/password`).send({ password: TEMP_PASSWORD }),
        await admin.delete(`${USERS}/${target}`),
      ]) {
        expect(res.status, target).toBe(403);
        expect(res.body.error.code).toBe('ROLE_NOT_ALLOWED');
      }
    }
    const untouched = await prisma.user.findMany({
      where: { id: { in: [otherAdminId, superId] } },
      select: { fullName: true, isActive: true, role: true },
    });
    expect(untouched.every((u) => u.fullName !== 'Hijacked' && u.isActive)).toBe(true);
  });

  it('flags which accounts each actor can manage, in the list and the detail', async () => {
    const flags = async (actor: ReturnType<typeof as>) => {
      const res = await actor.get(`${USERS}?search=users-&pageSize=100`);
      const rows = res.body.users as { id: string; canManage: boolean }[];
      return Object.fromEntries(
        [superId, adminId, otherAdminId, sellerId].map((id) => [
          id,
          rows.find((r) => r.id === id)?.canManage,
        ]),
      );
    };
    expect(await flags(superAdmin)).toEqual({
      [superId]: true, // its own account (only its name, phone, email and username)
      [adminId]: true,
      [otherAdminId]: true,
      [sellerId]: true,
    });
    expect(await flags(admin)).toEqual({
      [superId]: false,
      [adminId]: true, // its own account
      [otherAdminId]: false,
      [sellerId]: true,
    });

    expect((await admin.get(`${USERS}/${superId}`)).body.user.canManage).toBe(false);
    expect((await admin.get(`${USERS}/${sellerId}`)).body.user.canManage).toBe(true);
    expect((await superAdmin.get(`${USERS}/${otherAdminId}`)).body.user.canManage).toBe(true);
  });

  it('lists and filters the super admin for every admin', async () => {
    const res = await admin.get(`${USERS}?search=users-super&role=SUPER_ADMIN`);
    expect(res.status).toBe(200);
    expect(res.body.users.map((u: { id: string }) => u.id)).toEqual([superId]);
  });

  it('an account demoted a moment ago is refused, not trusted from its session', async () => {
    await prisma.user.update({ where: { id: otherAdminId }, data: { role: 'SELLER' } });
    try {
      // The session loaded before the change would be refused by requireRole on the next request
      // anyway; here the service itself re-reads the role under the lock.
      await expect(
        users.update(otherAdminId, sellerId, { fullName: 'Nope' }),
      ).rejects.toMatchObject({ statusCode: 403 });
    } finally {
      await prisma.user.update({ where: { id: otherAdminId }, data: { role: 'ADMIN' } });
    }
  });
});

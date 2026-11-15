import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'brands-admin@test.local';
const PREFIX = 'brand-test';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;

beforeAll(async () => {
  await prisma.brand.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  admin = await adminSession(app, ADMIN);
});

afterAll(async () => {
  await prisma.brand.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await deleteTestUsers(ADMIN);
});

describe('brands', () => {
  it('creates, rejects duplicates, updates, lists publicly, and deletes', async () => {
    const created = await admin.post('/api/v1/admin/brands').send({ name: `${PREFIX} Tissot` });
    expect(created.status).toBe(201);
    expect(created.body.brand.slug).toBe(`${PREFIX}-tissot`);

    const dup = await admin.post('/api/v1/admin/brands').send({ name: `${PREFIX} Tissot` });
    expect(dup.status).toBe(409);

    const id = created.body.brand.id as string;
    const updated = await admin.patch(`/api/v1/admin/brands/${id}`).send({ isActive: false });
    expect(updated.body.brand.isActive).toBe(false);

    const pub = await request(app).get('/api/v1/brands');
    expect(pub.body.brands.some((b: { id: string }) => b.id === id)).toBe(false);

    const del = await admin.delete(`/api/v1/admin/brands/${id}`);
    expect(del.status).toBe(204);
  });
});

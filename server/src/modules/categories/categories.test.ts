import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'categories-admin@test.local';
const PREFIX = 'cat-test';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;

beforeAll(async () => {
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  admin = await adminSession(app, ADMIN);
});

afterAll(async () => {
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await deleteTestUsers(ADMIN);
});

describe('categories', () => {
  it('requires authentication for admin endpoints', async () => {
    const res = await request(app).post('/api/v1/admin/categories').send({});
    expect(res.status).toBe(401);
  });

  it('creates a category and derives the slug from the French name', async () => {
    const res = await admin.post('/api/v1/admin/categories').send({
      nameAr: 'ساعات رجالية',
      nameFr: `${PREFIX} Montres Homme Élégance`,
    });
    expect(res.status).toBe(201);
    expect(res.body.category).toMatchObject({
      slug: `${PREFIX}-montres-homme-elegance`,
      nameAr: 'ساعات رجالية',
      isActive: true,
      sortOrder: 0,
      _count: { products: 0 },
    });
  });

  it('suffixes an auto-derived slug on collision and rejects an explicit duplicate', async () => {
    const auto = await admin
      .post('/api/v1/admin/categories')
      .send({ nameAr: 'x', nameFr: `${PREFIX} Montres Homme Élégance` });
    expect(auto.status).toBe(201);
    expect(auto.body.category.slug).toBe(`${PREFIX}-montres-homme-elegance-2`);

    const explicit = await admin
      .post('/api/v1/admin/categories')
      .send({ nameAr: 'x', nameFr: 'y', slug: `${PREFIX}-montres-homme-elegance` });
    expect(explicit.status).toBe(409);
  });

  it('validates input', async () => {
    const res = await admin
      .post('/api/v1/admin/categories')
      .send({ nameAr: '', nameFr: 'ok', slug: 'Bad Slug!' });
    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['nameAr', 'slug']));
  });

  it('updates, lists for admin, and hides inactive categories from the public list', async () => {
    const created = await admin
      .post('/api/v1/admin/categories')
      .send({ nameAr: 'نسائي', nameFr: `${PREFIX} Femme` });
    const id = created.body.category.id as string;

    const updated = await admin
      .patch(`/api/v1/admin/categories/${id}`)
      .send({ isActive: false, sortOrder: 5, descriptionFr: 'Collection femme' });
    expect(updated.status).toBe(200);
    expect(updated.body.category).toMatchObject({ isActive: false, sortOrder: 5 });

    const adminList = await admin.get('/api/v1/admin/categories');
    expect(adminList.body.categories.some((c: { id: string }) => c.id === id)).toBe(true);

    const publicList = await request(app).get('/api/v1/categories');
    expect(publicList.status).toBe(200);
    expect(publicList.body.categories.some((c: { id: string }) => c.id === id)).toBe(false);
    expect(publicList.body.categories[0]?.isActive).toBeUndefined();
  });

  it('rejects an empty update and returns 404 for unknown ids', async () => {
    const created = await admin
      .post('/api/v1/admin/categories')
      .send({ nameAr: 'a', nameFr: `${PREFIX} Empty Update` });
    const empty = await admin
      .patch(`/api/v1/admin/categories/${created.body.category.id}`)
      .send({});
    expect(empty.status).toBe(400);

    const missing = await admin.get('/api/v1/admin/categories/does-not-exist');
    expect(missing.status).toBe(404);
  });

  it('deletes an empty category', async () => {
    const created = await admin
      .post('/api/v1/admin/categories')
      .send({ nameAr: 'a', nameFr: `${PREFIX} Delete Me` });
    const id = created.body.category.id as string;
    const del = await admin.delete(`/api/v1/admin/categories/${id}`);
    expect(del.status).toBe(204);
    const after = await admin.get(`/api/v1/admin/categories/${id}`);
    expect(after.status).toBe(404);
  });
});

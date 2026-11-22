import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

/*
 * This file owns the PRIVACY and RETURNS page rows (FAQ and SHIPPING belong to faq.test.ts), so
 * test files never write the same row in parallel. Real rows are backed up and restored.
 */
const ADMIN = 'pages-admin@test.local';
const KEYS = ['PRIVACY', 'RETURNS'] as const;
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let backup: Awaited<ReturnType<typeof prisma.page.findMany>>;

const body = {
  titleAr: 'الخصوصية',
  titleFr: 'Confidentialité test',
  contentAr: 'محتوى',
  contentFr: 'Contenu',
  isPublished: false,
};

beforeAll(async () => {
  admin = await adminSession(app, ADMIN);
  backup = await prisma.page.findMany({ where: { key: { in: [...KEYS] } } });
  await prisma.page.deleteMany({ where: { key: { in: [...KEYS] } } });
});

afterAll(async () => {
  await prisma.page.deleteMany({ where: { key: { in: [...KEYS] } } });
  // Recreated with their own updatedAt, so the storefront date does not change.
  for (const page of backup) await prisma.page.create({ data: page });
  await deleteTestUsers(ADMIN);
});

describe('admin pages', () => {
  it('requires an admin session', async () => {
    expect((await request(app).get('/api/v1/admin/pages')).status).toBe(401);
    expect((await request(app).put('/api/v1/admin/pages/PRIVACY').send(body)).status).toBe(401);
  });

  it('lists all keys and upserts content; unknown keys and missing content are refused', async () => {
    const list = await admin.get('/api/v1/admin/pages');
    expect(list.body.pages.map((p: { key: string }) => p.key)).toEqual([
      'ABOUT',
      'FAQ',
      'SHIPPING',
      'RETURNS',
      'PRIVACY',
      'TERMS',
    ]);
    const saved = await admin.put('/api/v1/admin/pages/RETURNS').send(body);
    expect(saved.status).toBe(200);
    expect(saved.body.page).toMatchObject(body);
    expect((await admin.put('/api/v1/admin/pages/HOME').send(body)).status).toBe(400);
    expect(
      (await admin.put('/api/v1/admin/pages/RETURNS').send({ ...body, contentAr: '  ' })).status,
    ).toBe(400);
  });
});

describe('public pages', () => {
  it('hides unpublished pages, serves published ones, rejects unknown keys', async () => {
    await admin.put('/api/v1/admin/pages/PRIVACY').send(body);
    expect((await request(app).get('/api/v1/pages/PRIVACY')).status).toBe(404);
    expect(
      (await request(app).get('/api/v1/pages')).body.pages.map((p: { key: string }) => p.key),
    ).not.toContain('PRIVACY');

    await admin.put('/api/v1/admin/pages/PRIVACY').send({ ...body, isPublished: true });
    const ok = await request(app).get('/api/v1/pages/PRIVACY');
    expect(ok.status).toBe(200);
    expect(ok.body.page).toMatchObject({ key: 'PRIVACY', titleFr: 'Confidentialité test' });
    expect(ok.body.faq).toBeUndefined();
    expect((await request(app).get('/api/v1/pages/NOPE')).status).toBe(400);
  });

  it('lists published pages with their titles in page order', async () => {
    await admin.put('/api/v1/admin/pages/PRIVACY').send({ ...body, isPublished: true });
    await admin.put('/api/v1/admin/pages/RETURNS').send({ ...body, isPublished: true });
    const res = await request(app).get('/api/v1/pages');
    expect(res.status).toBe(200);
    const keys = res.body.pages.map((p: { key: string }) => p.key);
    expect(keys.indexOf('RETURNS')).toBeLessThan(keys.indexOf('PRIVACY'));
    expect(res.body.pages.find((p: { key: string }) => p.key === 'PRIVACY')).toEqual({
      key: 'PRIVACY',
      titleFr: 'Confidentialité test',
      titleAr: 'الخصوصية',
    });
  });
});

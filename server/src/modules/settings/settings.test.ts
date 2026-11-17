import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'settings-admin@test.local';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let original: Record<string, unknown> | null;

beforeAll(async () => {
  admin = await adminSession(app, ADMIN);
  original = await prisma.storeSetting.findUnique({ where: { id: 1 } });
});

afterAll(async () => {
  if (original) {
    const { id: _id, updatedAt: _u, ...data } = original as { id: number; updatedAt: Date };
    await prisma.storeSetting.update({ where: { id: 1 }, data });
  }
  await prisma.page.deleteMany({ where: { key: 'FAQ', titleFr: 'FAQ test' } });
  await deleteTestUsers(ADMIN);
});

describe('public settings', () => {
  it('returns public store settings without secrets or ids', async () => {
    const res = await request(app).get('/api/v1/settings');
    expect(res.status).toBe(200);
    expect(res.body.settings.id).toBeUndefined();
    expect(Object.keys(res.body.settings)).toEqual(
      expect.arrayContaining(['whatsappNumber', 'contactPhone', 'contactEmail', 'addressAr']),
    );
  });
});

describe('admin settings', () => {
  it('updates public values with validation and reflects them publicly', async () => {
    expect((await request(app).put('/api/v1/admin/settings').send({})).status).toBe(401);

    const bad = await admin.put('/api/v1/admin/settings').send({ whatsappNumber: '0550' });
    expect(bad.status).toBe(400);
    const unknown = await admin.put('/api/v1/admin/settings').send({ apiSecret: 'x' });
    expect(unknown.status).toBe(400);

    const ok = await admin.put('/api/v1/admin/settings').send({
      whatsappNumber: '+213550000000',
      contactEmail: '',
      instagramUrl: 'https://instagram.com/orologio',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.settings).toMatchObject({
      whatsappNumber: '+213550000000',
      contactEmail: null,
      instagramUrl: 'https://instagram.com/orologio',
    });
    const pub = await request(app).get('/api/v1/settings');
    expect(pub.body.settings.whatsappNumber).toBe('+213550000000');
  });

  it('accepts only http(s) Google Maps links and clears an empty one', async () => {
    for (const bad of ['javascript:alert(1)', 'ftp://maps.example/x', 'not a link']) {
      const res = await admin.put('/api/v1/admin/settings').send({ addressMapsUrl: bad });
      expect(res.status).toBe(400);
    }
    const url = 'https://maps.app.goo.gl/AbCdEf123';
    const ok = await admin.put('/api/v1/admin/settings').send({ addressMapsUrl: url });
    expect(ok.status).toBe(200);
    expect(ok.body.settings.addressMapsUrl).toBe(url);
    expect((await request(app).get('/api/v1/settings')).body.settings.addressMapsUrl).toBe(url);

    const cleared = await admin.put('/api/v1/admin/settings').send({ addressMapsUrl: '' });
    expect(cleared.body.settings.addressMapsUrl).toBeNull();
  });
});

describe('admin pages', () => {
  it('lists all keys and upserts content; unpublished pages stay private', async () => {
    const list = await admin.get('/api/v1/admin/pages');
    expect(list.body.pages.map((p: { key: string }) => p.key)).toEqual([
      'ABOUT',
      'FAQ',
      'SHIPPING',
      'RETURNS',
      'PRIVACY',
      'TERMS',
    ]);

    const body = {
      titleAr: 'الأسئلة',
      titleFr: 'FAQ test',
      contentAr: 'محتوى',
      contentFr: 'Contenu',
      isPublished: false,
    };
    const saved = await admin.put('/api/v1/admin/pages/FAQ').send(body);
    expect(saved.status).toBe(200);
    expect(saved.body.page).toMatchObject(body);
    expect((await request(app).get('/api/v1/pages/FAQ')).status).toBe(404);

    await admin.put('/api/v1/admin/pages/FAQ').send({ ...body, isPublished: true });
    const pub = await request(app).get('/api/v1/pages/FAQ');
    expect(pub.status).toBe(200);
    expect(pub.body.page.titleFr).toBe('FAQ test');

    expect((await admin.put('/api/v1/admin/pages/HOME').send(body)).status).toBe(400);
  });
});

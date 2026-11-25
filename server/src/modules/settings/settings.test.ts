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

  it('accepts only http(s) social links (each becomes a storefront href)', async () => {
    for (const field of ['instagramUrl', 'facebookUrl', 'tiktokUrl']) {
      for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com/x']) {
        const res = await admin.put('/api/v1/admin/settings').send({ [field]: bad });
        expect(res.status).toBe(400);
      }
    }
  });
});

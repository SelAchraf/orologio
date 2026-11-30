import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';
import { planSettingsSeed, seedSettings, settingsSeedSchema } from './settings.seed.js';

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
    await prisma.storeSetting.upsert({
      where: { id: 1 },
      create: { id: 1, ...data },
      update: data,
    });
  } else {
    await prisma.storeSetting.deleteMany({ where: { id: 1 } });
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

describe('settings seed', () => {
  const seed = settingsSeedSchema.parse({
    storeNameFr: 'OROLOGIO',
    whatsappNumber: '+213541998631',
    contactEmail: 'contact@example.com',
    instagramUrl: 'https://www.instagram.com/example',
  });

  it('refuses values the admin form refuses', () => {
    for (const bad of [
      { whatsappNumber: '0541998631' },
      { instagramUrl: 'javascript:alert(1)' },
      { contactEmail: 'not-an-email' },
      { apiSecret: 'x' },
    ]) {
      expect(settingsSeedSchema.safeParse(bad).success).toBe(false);
    }
  });

  it('plans: fills empty fields and default names, keeps owner values, --force overwrites', () => {
    const current = {
      storeNameFr: 'OROLOGIO',
      storeNameAr: 'OROLOGIO',
      whatsappNumber: '+213550000000',
      contactEmail: '',
      instagramUrl: null,
    };
    const named = settingsSeedSchema.parse({
      storeNameFr: 'Orologio DZ',
      storeNameAr: 'أورولوجيو',
    });
    expect(planSettingsSeed(current, { ...seed, ...named }, false)).toEqual({
      changes: {
        storeNameFr: 'Orologio DZ',
        storeNameAr: 'أورولوجيو',
        contactEmail: 'contact@example.com',
        instagramUrl: 'https://www.instagram.com/example',
      },
      outcomes: [
        ['storeNameFr', 'set'],
        ['whatsappNumber', 'kept (already set)'],
        ['contactEmail', 'set'],
        ['instagramUrl', 'set'],
        ['storeNameAr', 'set'],
      ],
    });
    const forced = planSettingsSeed({ ...current, storeNameFr: 'Mon magasin' }, seed, true);
    expect(forced.outcomes).toEqual([
      ['storeNameFr', 'overwritten'],
      ['whatsappNumber', 'overwritten'],
      ['contactEmail', 'set'],
      ['instagramUrl', 'set'],
    ]);
    expect(planSettingsSeed(null, seed, false).outcomes.every(([, o]) => o === 'set')).toBe(true);
  });

  it('creates the row, never overwrites an owner edit, and --force does', async () => {
    await prisma.storeSetting.deleteMany({ where: { id: 1 } });
    const first = await seedSettings(seed);
    expect(first.created).toBe(true);
    expect(await prisma.storeSetting.findUnique({ where: { id: 1 } })).toMatchObject({
      whatsappNumber: '+213541998631',
      contactEmail: 'contact@example.com',
    });

    const again = await seedSettings(seed);
    expect(again.outcomes.every(([, o]) => o === 'unchanged (same value)')).toBe(true);

    await admin.put('/api/v1/admin/settings').send({ whatsappNumber: '+213550000001' }).expect(200);
    const kept = await seedSettings(seed);
    expect(kept.outcomes).toContainEqual(['whatsappNumber', 'kept (already set)']);
    expect((await prisma.storeSetting.findUnique({ where: { id: 1 } }))?.whatsappNumber).toBe(
      '+213550000001',
    );

    const forced = await seedSettings(seed, { force: true });
    expect(forced.outcomes).toContainEqual(['whatsappNumber', 'overwritten']);
    expect((await prisma.storeSetting.findUnique({ where: { id: 1 } }))?.whatsappNumber).toBe(
      '+213541998631',
    );
  });
});

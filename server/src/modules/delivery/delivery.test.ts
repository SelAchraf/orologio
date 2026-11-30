import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { WILAYA_COUNT } from '../../lib/wilayas.js';
import { adminSession } from '../../test/admin-session.js';
import { borrowDeliveryRates } from '../../test/delivery-rates.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'delivery-admin@test.local';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;

// Test wilayas 57 and 58; the shop's real fees for them are restored when the suite ends.
let restoreRates: (() => Promise<void>) | undefined;

beforeAll(async () => {
  restoreRates = await borrowDeliveryRates([57, 58]);
  await prisma.deliveryRate.deleteMany({ where: { wilayaCode: { in: [57, 58] } } });
  admin = await adminSession(app, ADMIN);
});

afterAll(async () => {
  await prisma.deliveryRate.deleteMany({ where: { wilayaCode: { in: [57, 58] } } });
  await deleteTestUsers(ADMIN);
  await restoreRates?.();
});

describe('delivery rates', () => {
  it('requires admin for configuration', async () => {
    const res = await request(app).put('/api/v1/admin/delivery-rates/57').send({ homeFee: 800 });
    expect(res.status).toBe(401);
  });

  it('upserts rates by wilaya code with reference names, and lists all 69 wilayas for admins', async () => {
    const created = await admin
      .put('/api/v1/admin/delivery-rates/57')
      .send({ homeFee: 800, stopDeskFee: 500 });
    expect(created.status).toBe(200);
    expect(created.body.rate).toMatchObject({
      wilayaCode: 57,
      nameFr: "El M'Ghair",
      homeFee: '800',
      stopDeskFee: '500',
      isActive: true,
    });

    const updated = await admin
      .put('/api/v1/admin/delivery-rates/57')
      .send({ homeFee: '900.50', stopDeskFee: null });
    expect(updated.body.rate).toMatchObject({ homeFee: '900.5', stopDeskFee: null });

    const bad = await admin
      .put(`/api/v1/admin/delivery-rates/${WILAYA_COUNT + 1}`)
      .send({ homeFee: 1 });
    expect(bad.status).toBe(400);
    const renamed = await admin
      .put('/api/v1/admin/delivery-rates/57')
      .send({ homeFee: 1, nameFr: 'Hack' });
    expect(renamed.status).toBe(400);

    const list = await admin.get('/api/v1/admin/delivery-rates');
    expect(list.body.wilayas).toHaveLength(WILAYA_COUNT);
    const w57 = list.body.wilayas.find((w: { code: number }) => w.code === 57);
    expect(w57.rate.homeFee).toBe('900.5');
  });

  it('exposes only active rates publicly', async () => {
    await admin.put('/api/v1/admin/delivery-rates/58').send({ homeFee: 1000, isActive: false });
    const res = await request(app).get('/api/v1/delivery-rates');
    expect(res.status).toBe(200);
    const codes = res.body.rates.map((r: { wilayaCode: number }) => r.wilayaCode);
    expect(codes).toContain(57);
    expect(codes).not.toContain(58);
    expect(res.body.rates.find((r: { wilayaCode: number }) => r.wilayaCode === 57)).toEqual({
      wilayaCode: 57,
      nameAr: 'المغير',
      nameFr: "El M'Ghair",
      homeFee: '900.5',
      stopDeskFee: null,
    });
  });

  it('deletes a configured rate', async () => {
    expect((await admin.delete('/api/v1/admin/delivery-rates/58')).status).toBe(204);
    expect((await admin.delete('/api/v1/admin/delivery-rates/58')).status).toBe(404);
  });
});

describe('commune reference list (D-051)', () => {
  it('lists the communes of a wilaya with both names, cached for a day', async () => {
    const res = await request(app).get('/api/v1/delivery-rates/61/communes');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=86400');
    // El Kantara, created in 2026 from Biskra (Law 26-06): five communes, ONS codes kept.
    expect(res.body.communes).toHaveLength(5);
    expect(res.body.communes).toContainEqual({
      code: 717,
      nameFr: 'El Kantara',
      nameAr: 'القنطرة',
    });
  });

  it('covers 1,541 communes over every wilaya and refuses an unknown wilaya', async () => {
    let total = 0;
    for (let code = 1; code <= WILAYA_COUNT; code++) {
      const res = await request(app).get(`/api/v1/delivery-rates/${code}/communes`);
      expect(res.body.communes.length, String(code)).toBeGreaterThan(0);
      total += res.body.communes.length;
    }
    expect(total).toBe(1541);
    expect((await request(app).get('/api/v1/delivery-rates/70/communes')).status).toBe(400);
  });
});

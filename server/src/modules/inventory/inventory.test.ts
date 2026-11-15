import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'inventory-admin@test.local';
const PREFIX = 'inv-test';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let variantId: string;

beforeAll(async () => {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  admin = await adminSession(app, ADMIN);
  const created = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة',
    nameFr: `${PREFIX} Montre`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: [{ sku: 'INVTEST-A', nameAr: 'a', nameFr: 'a', price: 1000, stockQuantity: 2 }],
  });
  variantId = created.body.product.variants[0].id;
});

afterAll(async () => {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await deleteTestUsers(ADMIN);
});

describe('inventory', () => {
  it('lists stock with low-stock filtering', async () => {
    const low = await admin.get(
      `/api/v1/admin/inventory?lowStock=true&threshold=2&search=${PREFIX}`,
    );
    expect(low.status).toBe(200);
    expect(low.body.variants.map((v: { id: string }) => v.id)).toContain(variantId);

    const notLow = await admin.get(
      `/api/v1/admin/inventory?lowStock=true&threshold=1&search=${PREFIX}`,
    );
    expect(notLow.body.variants).toHaveLength(0);
  });

  it('applies signed adjustments, records movements, and refuses negative stock', async () => {
    const up = await admin
      .post('/api/v1/admin/inventory/adjustments')
      .send({ variantId, quantity: 5, note: 'Reçu' });
    expect(up.status).toBe(201);
    expect(up.body.variant.stockQuantity).toBe(7);
    expect(up.body.movement).toMatchObject({
      type: 'MANUAL_ADJUSTMENT',
      quantity: 5,
      note: 'Reçu',
    });
    expect(up.body.movement.createdBy.id).toBeDefined();

    const down = await admin
      .post('/api/v1/admin/inventory/adjustments')
      .send({ variantId, quantity: -7 });
    expect(down.body.variant.stockQuantity).toBe(0);

    const negative = await admin
      .post('/api/v1/admin/inventory/adjustments')
      .send({ variantId, quantity: -1 });
    expect(negative.status).toBe(409);

    const zero = await admin
      .post('/api/v1/admin/inventory/adjustments')
      .send({ variantId, quantity: 0 });
    expect(zero.status).toBe(400);

    const unknown = await admin
      .post('/api/v1/admin/inventory/adjustments')
      .send({ variantId: 'nope', quantity: 1 });
    expect(unknown.status).toBe(404);

    const movements = await admin.get(`/api/v1/admin/inventory/movements?variantId=${variantId}`);
    expect(movements.body.movements.map((m: { quantity: number }) => m.quantity)).toEqual([-7, 5]);
    expect(movements.body.meta.total).toBe(2);
  });
});

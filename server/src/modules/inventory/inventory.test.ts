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
let productId: string;
let otherProductId: string;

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
  productId = created.body.product.id;
  const other = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة أخرى',
    nameFr: `${PREFIX} Chrono Zeta`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: [{ sku: 'INVTEST-B', nameAr: 'b', nameFr: 'b', price: 1000, stockQuantity: 10 }],
  });
  otherProductId = other.body.product.id;
  await admin
    .post('/api/v1/admin/inventory/adjustments')
    .send({ variantId: other.body.product.variants[0].id, quantity: 3, note: 'Arrivage zeta' });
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

  describe('movements list', () => {
    const ids = (body: { movements: { variant: { product: { id: string } } }[] }) =>
      body.movements.map((m) => m.variant.product.id);

    it('searches by SKU, product name and note, case-insensitively', async () => {
      const bySku = await admin.get('/api/v1/admin/inventory/movements?search=invtest-b');
      expect(bySku.status).toBe(200);
      expect(ids(bySku.body)).toEqual([otherProductId]);

      const byName = await admin.get('/api/v1/admin/inventory/movements?search=chrono%20ZETA');
      expect(ids(byName.body)).toEqual([otherProductId]);

      const byNote = await admin.get('/api/v1/admin/inventory/movements?search=ARRIVAGE%20zeta');
      expect(ids(byNote.body)).toEqual([otherProductId]);
    });

    it('filters by product and by type, with current stock and thumbnail', async () => {
      const own = await admin.get(`/api/v1/admin/inventory/movements?productId=${productId}`);
      expect(own.status).toBe(200);
      expect(own.body.meta.total).toBeGreaterThan(0);
      expect(ids(own.body).every((id) => id === productId)).toBe(true);
      expect(own.body.movements[0].variant.stockQuantity).toBe(0);
      expect(own.body.movements[0].variant.product).toHaveProperty('image', null);
      expect(own.body.movements[0].variant.product).not.toHaveProperty('images');

      const manual = await admin.get(
        `/api/v1/admin/inventory/movements?productId=${otherProductId}&type=MANUAL_ADJUSTMENT`,
      );
      expect(manual.body.movements).toHaveLength(1);
      expect(manual.body.movements[0]).toMatchObject({ type: 'MANUAL_ADJUSTMENT', quantity: 3 });
      expect(manual.body.movements[0].variant.stockQuantity).toBe(13);

      const confirmed = await admin.get(
        `/api/v1/admin/inventory/movements?productId=${otherProductId}&type=ORDER_CONFIRMED`,
      );
      expect(confirmed.body.movements).toHaveLength(0);
      expect(confirmed.body.meta.total).toBe(0);

      const badType = await admin.get('/api/v1/admin/inventory/movements?type=NOPE');
      expect(badType.status).toBe(400);
    });

    it('paginates newest first with page metadata', async () => {
      const page1 = await admin.get(
        `/api/v1/admin/inventory/movements?search=${PREFIX}&pageSize=1&page=1`,
      );
      const total = page1.body.meta.total;
      expect(total).toBeGreaterThanOrEqual(3);
      expect(page1.body.meta).toEqual({ page: 1, pageSize: 1, total, totalPages: total });
      expect(page1.body.movements).toHaveLength(1);

      const page2 = await admin.get(
        `/api/v1/admin/inventory/movements?search=${PREFIX}&pageSize=1&page=2`,
      );
      expect(page2.body.meta.page).toBe(2);
      expect(page2.body.movements[0].id).not.toBe(page1.body.movements[0].id);
      expect(page1.body.movements[0].createdAt >= page2.body.movements[0].createdAt).toBe(true);
    });
  });
});

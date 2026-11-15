import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'admin-orders@test.local';
const PREFIX = 'adm-ord-test';
const WILAYA = 53; // In Salah
const CUSTOMER = 'Lifecycle Test';
const app = createApp();

let admin: Awaited<ReturnType<typeof adminSession>>;
let adminId: string;
let single: string; // stock 1
let plenty: string; // stock 5

const customer = {
  fullName: CUSTOMER,
  phone: '0661 00 00 00',
  commune: 'In Salah',
  address: 'Quartier central, maison 4',
};
const delivery = { wilayaCode: WILAYA, deliveryType: 'HOME' };

function manualOrder(items: { variantId: string; quantity: number }[]) {
  return admin.post('/api/v1/admin/orders').send({ items, customer, delivery });
}
async function stockOf(variantId: string) {
  return (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } }))
    .stockQuantity;
}
async function cleanup() {
  await prisma.order.deleteMany({ where: { customerName: CUSTOMER } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.deliveryRate.deleteMany({ where: { wilayaCode: WILAYA } });
}

beforeAll(async () => {
  await cleanup();
  admin = await adminSession(app, ADMIN);
  adminId = (await admin.get('/api/v1/admin/auth/me')).body.user.id;
  await admin.put(`/api/v1/admin/delivery-rates/${WILAYA}`).send({ homeFee: 500 });
  const created = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة',
    nameFr: `${PREFIX} Montre`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: [
      { sku: 'ADMORD-SINGLE', nameAr: 'a', nameFr: 'Unique', price: 1000, stockQuantity: 1 },
      { sku: 'ADMORD-PLENTY', nameAr: 'b', nameFr: 'Stock', price: 2000, stockQuantity: 5 },
    ],
  });
  const bySku = (sku: string) =>
    created.body.product.variants.find((v: { sku: string }) => v.sku === sku).id as string;
  single = bySku('ADMORD-SINGLE');
  plenty = bySku('ADMORD-PLENTY');
  await admin
    .patch(`/api/v1/admin/products/${created.body.product.id}`)
    .send({ isPublished: true });
});

afterAll(async () => {
  await cleanup();
  await deleteTestUsers(ADMIN);
});

describe('manual WhatsApp orders (D-020)', () => {
  it('records a staff-entered order with the same pricing and snapshot rules', async () => {
    const res = await manualOrder([{ variantId: plenty, quantity: 1 }]);
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({
      source: 'WHATSAPP',
      status: 'PENDING',
      customerPhone: '0661000000',
      wilayaName: 'In Salah',
      subtotal: '2000',
      deliveryFee: '500',
      total: '2500',
      createdBy: { id: adminId },
    });
    expect(res.body.order.statusHistory).toHaveLength(1);
    expect(res.body.order.statusHistory[0]).toMatchObject({
      fromStatus: null,
      toStatus: 'PENDING',
      changedBy: { id: adminId },
    });
    expect(res.body.order.items[0]).toMatchObject({ sku: 'ADMORD-PLENTY', unitPrice: '2000' });

    const website = await admin
      .post('/api/v1/admin/orders')
      .send({ items: [{ variantId: plenty, quantity: 1 }], customer, delivery, source: 'WEBSITE' });
    expect(website.status).toBe(400);

    const anonymous = await request(app)
      .post('/api/v1/admin/orders')
      .send({ items: [{ variantId: plenty, quantity: 1 }], customer, delivery });
    expect(anonymous.status).toBe(401);
  });
});

describe('admin order list and detail', () => {
  it('lists with filters, search, and pagination; returns detail or 404', async () => {
    const list = await admin.get(`/api/v1/admin/orders?source=WHATSAPP&search=0661000000`);
    expect(list.status).toBe(200);
    expect(list.body.orders.length).toBeGreaterThanOrEqual(1);
    expect(list.body.orders[0]).toMatchObject({
      source: 'WHATSAPP',
      customerName: CUSTOMER,
      itemCount: 1,
    });
    expect(list.body.meta).toMatchObject({ page: 1, pageSize: 20 });

    const none = await admin.get(`/api/v1/admin/orders?status=DELIVERED&search=0661000000`);
    expect(none.body.orders).toHaveLength(0);

    const byNumber = await admin.get(
      `/api/v1/admin/orders?search=${list.body.orders[0].orderNumber}`,
    );
    expect(byNumber.body.orders).toHaveLength(1);

    const detail = await admin.get(`/api/v1/admin/orders/${list.body.orders[0].id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.order.items).toHaveLength(1);
    expect(detail.body.order.stockMovements).toEqual([]);

    expect((await admin.get('/api/v1/admin/orders/nope')).status).toBe(404);

    const note = await admin
      .patch(`/api/v1/admin/orders/${list.body.orders[0].id}`)
      .send({ internalNote: 'Appeler après 18h' });
    expect(note.body.order.internalNote).toBe('Appeler après 18h');
  });
});

describe('status transitions and stock policy (D-018)', () => {
  it('walks the happy path, decrementing stock once on confirmation', async () => {
    const { body } = await manualOrder([{ variantId: plenty, quantity: 2 }]);
    const id = body.order.id as string;
    expect(await stockOf(plenty)).toBe(5);

    const skip = await admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status: 'SHIPPED' });
    expect(skip.status).toBe(409);
    expect(skip.body.error.details).toEqual({
      from: 'PENDING',
      allowed: ['CONFIRMED', 'CANCELLED'],
    });

    const confirmed = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CONFIRMED', note: 'Client joint par téléphone' });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.order.status).toBe('CONFIRMED');
    expect(confirmed.body.order.confirmedAt).not.toBeNull();
    expect(confirmed.body.order.stockMovements).toEqual([
      expect.objectContaining({ variantId: plenty, type: 'ORDER_CONFIRMED', quantity: -2 }),
    ]);
    expect(await stockOf(plenty)).toBe(3);

    for (const status of ['PROCESSING', 'SHIPPED', 'DELIVERED'] as const) {
      const res = await admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status });
      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe(status);
    }
    const final = await admin.get(`/api/v1/admin/orders/${id}`);
    expect(final.body.order.deliveredAt).not.toBeNull();
    expect(final.body.order.statusHistory.map((h: { toStatus: string }) => h.toStatus)).toEqual([
      'PENDING',
      'CONFIRMED',
      'PROCESSING',
      'SHIPPED',
      'DELIVERED',
    ]);
    expect(final.body.order.statusHistory[1]).toMatchObject({
      note: 'Client joint par téléphone',
      changedBy: { id: adminId },
    });

    const cancelDelivered = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CANCELLED', note: 'trop tard' });
    expect(cancelDelivered.status).toBe(409);
    expect(await stockOf(plenty)).toBe(3);
  });

  it('restores stock exactly once when a confirmed order is cancelled', async () => {
    const { body } = await manualOrder([{ variantId: plenty, quantity: 1 }]);
    const id = body.order.id as string;
    await admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status: 'CONFIRMED' });
    await admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status: 'PROCESSING' });
    expect(await stockOf(plenty)).toBe(2);

    const noReason = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CANCELLED' });
    expect(noReason.status).toBe(400);

    const cancelled = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CANCELLED', note: 'Client injoignable' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'Client injoignable',
    });
    expect(cancelled.body.order.cancelledAt).not.toBeNull();
    expect(await stockOf(plenty)).toBe(3);

    const movements = await prisma.stockMovement.findMany({ where: { orderId: id } });
    expect(movements.map((m) => [m.type, m.quantity]).sort()).toEqual([
      ['ORDER_CANCELLED', 1],
      ['ORDER_CONFIRMED', -1],
    ]);

    // Terminal: a second cancellation is refused and nothing moves.
    const again = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CANCELLED', note: 'encore' });
    expect(again.status).toBe(409);
    expect(await stockOf(plenty)).toBe(3);
  });

  it('cancelling a pending order touches no stock', async () => {
    const { body } = await manualOrder([{ variantId: plenty, quantity: 3 }]);
    const res = await admin
      .patch(`/api/v1/admin/orders/${body.order.id}/status`)
      .send({ status: 'CANCELLED', note: 'Doublon' });
    expect(res.status).toBe(200);
    expect(res.body.order.stockMovements).toEqual([]);
    expect(await stockOf(plenty)).toBe(3);
  });

  it('never oversells when two orders for the last unit are confirmed concurrently', async () => {
    const a = (await manualOrder([{ variantId: single, quantity: 1 }])).body.order.id as string;
    const b = (await manualOrder([{ variantId: single, quantity: 1 }])).body.order.id as string;
    expect(await stockOf(single)).toBe(1);

    const results = await Promise.all(
      [a, b].map((id) =>
        admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status: 'CONFIRMED' }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const loser = results.find((r) => r.status === 409)!;
    expect(loser.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(loser.body.error.details).toEqual([{ variantId: single, sku: 'ADMORD-SINGLE' }]);
    expect(await stockOf(single)).toBe(0);
    expect(
      await prisma.stockMovement.count({ where: { variantId: single, type: 'ORDER_CONFIRMED' } }),
    ).toBe(1);

    // The losing order stays PENDING and can be confirmed once stock returns.
    const statuses = await Promise.all([a, b].map((id) => admin.get(`/api/v1/admin/orders/${id}`)));
    expect(statuses.map((s) => s.body.order.status).sort()).toEqual(['CONFIRMED', 'PENDING']);
  });
});

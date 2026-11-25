import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { borrowDeliveryRates } from '../../test/delivery-rates.js';
import { deleteTestUsers } from '../../test/users.js';
import { createWebsiteOrder } from '../orders/orders.service.js';
import { algiersDate, startOfAlgiersDay } from './dashboard.service.js';

const ADMIN = 'dashboard-admin@test.local';
const PREFIX = 'dash-test';
const CUSTOMER = 'Dashboard Test';
const WILAYA = 52;
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let variantId: string;

async function cleanup() {
  await prisma.order.deleteMany({ where: { customerName: CUSTOMER } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.deliveryRate.deleteMany({ where: { wilayaCode: WILAYA } });
}

// Restores the shop's real fees for these wilayas when the suite ends.
let restoreRates: (() => Promise<void>) | undefined;

beforeAll(async () => {
  restoreRates = await borrowDeliveryRates([WILAYA]);
  await cleanup();
  admin = await adminSession(app, ADMIN);
  await admin.put(`/api/v1/admin/delivery-rates/${WILAYA}`).send({ homeFee: 700 });
  const created = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة',
    nameFr: `${PREFIX} Montre`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: [{ sku: 'DASH-1', nameAr: 'a', nameFr: 'a', price: 5000, stockQuantity: 4 }],
  });
  variantId = created.body.product.variants[0].id;
  await admin
    .patch(`/api/v1/admin/products/${created.body.product.id}`)
    .send({ isPublished: true });
});

afterAll(async () => {
  await cleanup();
  await deleteTestUsers(ADMIN);
  await restoreRates?.();
});

describe('admin dashboard', () => {
  it('starts the day at midnight in Algiers (UTC+1)', () => {
    expect(startOfAlgiersDay(new Date('2026-11-19T23:30:00Z')).toISOString()).toBe(
      '2026-11-19T23:00:00.000Z',
    );
    expect(startOfAlgiersDay(new Date('2026-11-19T10:00:00Z')).toISOString()).toBe(
      '2026-11-18T23:00:00.000Z',
    );
  });

  it('dates a day in Algiers time', () => {
    expect(algiersDate(new Date('2026-11-19T23:30:00Z'))).toBe('2026-11-20');
    expect(algiersDate(new Date('2026-11-19T22:59:00Z'))).toBe('2026-11-19');
  });

  it('reports counts, delivered revenue per channel, low stock, and recent orders', async () => {
    const before = await admin.get('/api/v1/admin/dashboard');
    expect(before.status).toBe(200);

    const { order } = await createWebsiteOrder({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 2 }],
      customer: {
        fullName: CUSTOMER,
        phone: '0770000000',
        commune: 'Béni Abbès',
        address: 'Rue 1, n° 2',
      },
      delivery: { wilayaCode: WILAYA, deliveryType: 'HOME' },
    });
    const { id } = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: order.orderNumber },
      select: { id: true },
    });
    for (const status of ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']) {
      await admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status });
    }
    const sale = await admin.post('/api/v1/admin/boutique-sales').send({
      clientRequestId: randomUUID(),
      lines: [{ variantId, quantity: 1 }],
      paymentMethod: 'CASH',
      discount: 500,
      customerName: CUSTOMER,
    });
    expect(sale.status).toBe(201);

    const after = await admin.get('/api/v1/admin/dashboard');
    const b = before.body;
    const a = after.body;
    // Other test files run concurrently against the same database, so compare with >= deltas.
    expect(a.ordersByStatus.DELIVERED).toBeGreaterThanOrEqual(b.ordersByStatus.DELIVERED + 1);
    expect(a.newOrders7d.WEBSITE).toBeGreaterThanOrEqual(b.newOrders7d.WEBSITE + 1);
    expect(a.newOrders7d.BOUTIQUE).toBeGreaterThanOrEqual(b.newOrders7d.BOUTIQUE + 1);
    const delta = (pick: (body: typeof a) => string) => Number(pick(a)) - Number(pick(b));
    // Website: subtotal 10 000 (fee excluded from revenue), 10 700 collected.
    expect(delta((d) => d.revenue.allTime.byChannel.WEBSITE.revenue)).toBeGreaterThanOrEqual(10000);
    expect(delta((d) => d.revenue.allTime.byChannel.WEBSITE.collected)).toBeGreaterThanOrEqual(
      10700,
    );
    // Boutique: 5 000 − 500 discount, cash, counted today.
    expect(delta((d) => d.revenue.today.byChannel.BOUTIQUE.revenue)).toBeGreaterThanOrEqual(4500);
    expect(
      delta((d) => d.revenue.today.byChannel.BOUTIQUE.byPayment.CASH.collected),
    ).toBeGreaterThanOrEqual(4500);
    expect(delta((d) => d.revenue.allTime.revenue)).toBeGreaterThanOrEqual(14500);
    expect(a.revenue.last30Days.deliveredOrders).toBeGreaterThanOrEqual(
      b.revenue.last30Days.deliveredOrders + 2,
    );
    expect(a.lowStock.threshold).toBe(3);
    expect(a.lowStock.variants.map((v: { id: string }) => v.id)).toContain(variantId);
    expect(a.recentOrders.map((o: { orderNumber: string }) => o.orderNumber)).toContain(
      order.orderNumber,
    );
    expect(a.products.published).toBeGreaterThanOrEqual(1);

    // Previous period and average basket.
    expect(a.revenue.previous30Days).toHaveProperty('revenue');
    expect(Number(a.revenue.allTime.averageOrder)).toBeGreaterThan(0);

    // Daily trend: 30 Algiers days ending today, today's boutique sale included.
    expect(a.trend).toHaveLength(30);
    const today = a.trend.at(-1);
    expect(today.date).toBe(algiersDate(new Date()));
    expect(Number(today.BOUTIQUE.revenue)).toBeGreaterThanOrEqual(4500);
    expect(today.BOUTIQUE.sales).toBeGreaterThanOrEqual(1);
    expect(Number(today.WEBSITE.revenue)).toBeGreaterThanOrEqual(10000);

    // Best sellers and website outcomes over 30 days.
    const best = a.topProducts30d.find((p: { nameFr: string }) => p.nameFr.startsWith(PREFIX));
    if (best) expect(best.quantity).toBe(3);
    expect(a.website30d.delivered).toBeGreaterThanOrEqual(1);
    expect(a.website30d.deliveryRate).not.toBeNull();
    expect(a.website30d.created).toBe(
      a.website30d.delivered + a.website30d.cancelled + a.website30d.open,
    );
    expect(a.topWilayas30d.length).toBeGreaterThanOrEqual(1);
  });

  it('lists pending orders that the current stock cannot fill', async () => {
    // 1 unit left (4 − 2 − 1): a pending order for 2 cannot be confirmed.
    const before = await admin.get('/api/v1/admin/dashboard');
    await createWebsiteOrder({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
      customer: { fullName: CUSTOMER, phone: '0770000001', commune: 'Béchar', address: 'Rue 3' },
      delivery: { wilayaCode: WILAYA, deliveryType: 'HOME' },
    });
    await createWebsiteOrder({
      clientRequestId: randomUUID(),
      items: [{ variantId, quantity: 1 }],
      customer: { fullName: CUSTOMER, phone: '0770000002', commune: 'Béchar', address: 'Rue 4' },
      delivery: { wilayaCode: WILAYA, deliveryType: 'HOME' },
    });
    // Stock drops to 0 after the orders were placed (orders do not reserve stock, D-018).
    await prisma.productVariant.update({ where: { id: variantId }, data: { stockQuantity: 0 } });

    const after = await admin.get('/api/v1/admin/dashboard');
    const q = after.body.queue;
    expect(q.pendingShortStock).toBeGreaterThanOrEqual(before.body.queue.pendingShortStock + 2);
    expect(q.outOfStock).toBeGreaterThanOrEqual(1);
    expect(q.staleAfterHours).toBe(48);
    expect(new Date(q.oldestPendingAt).getTime()).toBeLessThanOrEqual(Date.now());
    expect(after.body.ordersByStatus.PENDING).toBeGreaterThanOrEqual(2);
  });
});

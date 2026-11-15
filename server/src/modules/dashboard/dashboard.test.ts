import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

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

beforeAll(async () => {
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
});

describe('admin dashboard', () => {
  it('reports counts, delivered revenue, low stock, and recent orders', async () => {
    const before = await admin.get('/api/v1/admin/dashboard');
    expect(before.status).toBe(200);

    const order = await admin.post('/api/v1/admin/orders').send({
      items: [{ variantId, quantity: 2 }],
      customer: {
        fullName: CUSTOMER,
        phone: '0770000000',
        commune: 'Béni Abbès',
        address: 'Rue 1, n° 2',
      },
      delivery: { wilayaCode: WILAYA, deliveryType: 'HOME' },
    });
    const id = order.body.order.id as string;
    for (const status of ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']) {
      await admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status });
    }

    const after = await admin.get('/api/v1/admin/dashboard');
    const b = before.body;
    const a = after.body;
    // Other test files run concurrently against the same database, so compare with >= deltas.
    expect(a.ordersByStatus.DELIVERED).toBeGreaterThanOrEqual(b.ordersByStatus.DELIVERED + 1);
    expect(a.newOrders7d.WHATSAPP).toBeGreaterThanOrEqual(b.newOrders7d.WHATSAPP + 1);
    expect(
      Number(a.revenue.allTime.revenue) - Number(b.revenue.allTime.revenue),
    ).toBeGreaterThanOrEqual(10000);
    expect(
      Number(a.revenue.allTime.collected) - Number(b.revenue.allTime.collected),
    ).toBeGreaterThanOrEqual(10700);
    expect(a.revenue.last30Days.deliveredOrders).toBeGreaterThanOrEqual(
      b.revenue.last30Days.deliveredOrders + 1,
    );
    expect(a.lowStock.threshold).toBe(3);
    expect(a.lowStock.variants.map((v: { id: string }) => v.id)).toContain(variantId);
    expect(a.recentOrders.map((o: { orderNumber: string }) => o.orderNumber)).toContain(
      order.body.order.orderNumber,
    );
    expect(a.products.published).toBeGreaterThanOrEqual(1);
  });
});

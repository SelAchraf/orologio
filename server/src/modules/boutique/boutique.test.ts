import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { env } from '../../config/env.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers, TEST_PASSWORD, testUsername } from '../../test/users.js';

const ADMIN = 'boutique-admin@test.local';
const PREFIX = 'btq-test';
const SKU = 'BTQTEST';
const BRAND = 'Btqtest Horlogerie';
const app = createApp();

let admin: Awaited<ReturnType<typeof adminSession>>;
let adminId: string;
let brandId: string;
let productId: string;
let watch: string; // 10 000 DA
let strap: string; // 1 500 DA
let last: string; // 4 000 DA, used for the last-unit race
let retired: string; // inactive variant

const STOCK = { watch: 5, strap: 10, last: 1, retired: 3 };

function sale(body: Record<string, unknown>) {
  return admin
    .post('/api/v1/admin/boutique-sales')
    .send({ clientRequestId: randomUUID(), paymentMethod: 'CASH', ...body });
}
async function stockOf(variantId: string) {
  return (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } }))
    .stockQuantity;
}
async function setStock() {
  for (const [id, qty] of [
    [watch, STOCK.watch],
    [strap, STOCK.strap],
    [last, STOCK.last],
    [retired, STOCK.retired],
  ] as const) {
    await prisma.productVariant.update({ where: { id }, data: { stockQuantity: qty } });
  }
}
async function cleanup() {
  // Boutique sales may have no customer name: find them through the SKU snapshot on their lines.
  await prisma.order.deleteMany({ where: { items: { some: { sku: { startsWith: SKU } } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.brand.deleteMany({ where: { name: BRAND } });
}

beforeAll(async () => {
  await cleanup();
  admin = await adminSession(app, ADMIN);
  adminId = (await admin.get('/api/v1/admin/auth/me')).body.user.id;
  brandId = (await admin.post('/api/v1/admin/brands').send({ name: BRAND })).body.brand.id;
  const created = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة',
    nameFr: `${PREFIX} Chronographe`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    brandId,
    variants: [
      { sku: `${SKU}-WATCH`, nameAr: 'a', nameFr: 'Acier', price: 10000, stockQuantity: 5 },
      { sku: `${SKU}-STRAP`, nameAr: 'b', nameFr: 'Bracelet', price: 1500, stockQuantity: 10 },
      { sku: `${SKU}-LAST`, nameAr: 'c', nameFr: 'Or', price: 4000, stockQuantity: 1 },
      { sku: `${SKU}-OLD`, nameAr: 'd', nameFr: 'Ancien', price: 900, stockQuantity: 3 },
    ],
  });
  expect(created.status).toBe(201);
  productId = created.body.product.id;
  const bySku = (sku: string) =>
    created.body.product.variants.find((v: { sku: string }) => v.sku === sku).id as string;
  watch = bySku(`${SKU}-WATCH`);
  strap = bySku(`${SKU}-STRAP`);
  last = bySku(`${SKU}-LAST`);
  retired = bySku(`${SKU}-OLD`);
  await prisma.productVariant.update({ where: { id: retired }, data: { isActive: false } });
  // The product stays unpublished: a shelf item can be sold before it is listed online.
});

beforeEach(async () => {
  await prisma.order.deleteMany({ where: { items: { some: { sku: { startsWith: SKU } } } } });
  await setStock();
});

afterAll(async () => {
  await cleanup();
  await deleteTestUsers(ADMIN);
});

describe('boutique sale (D-034)', () => {
  it('records a DELIVERED in-store sale priced from the database and decrements stock', async () => {
    const res = await sale({
      lines: [
        { variantId: watch, quantity: 1 },
        { variantId: strap, quantity: 2 },
      ],
      paymentMethod: 'CARD',
      discount: '1000',
      customerName: 'Client Comptoir',
      customerPhone: '+213 661 22 33 44',
      internalNote: 'Gravure offerte',
    });
    expect(res.status).toBe(201);
    expect(res.body.sale).toMatchObject({
      source: 'BOUTIQUE',
      status: 'DELIVERED',
      paymentMethod: 'CARD',
      customerName: 'Client Comptoir',
      customerPhone: '0661223344',
      subtotal: '13000',
      discount: '1000',
      total: '12000',
      internalNote: 'Gravure offerte',
      createdBy: { id: adminId },
    });
    expect(res.body.sale.orderNumber).toMatch(/^ORO-[A-Z2-9]{8}$/);
    expect(res.body.sale.items).toHaveLength(2);
    expect(res.body.sale.items[0]).toMatchObject({ sku: `${SKU}-WATCH`, unitPrice: '10000' });

    const stored = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: res.body.sale.orderNumber },
      include: { statusHistory: true, stockMovements: true },
    });
    expect(stored).toMatchObject({
      deliveryType: 'IN_STORE',
      wilayaCode: null,
      address: null,
      createdById: adminId,
    });
    expect(stored.deliveryFee.toString()).toBe('0');
    expect(stored.confirmedAt).not.toBeNull();
    expect(stored.deliveredAt).not.toBeNull();
    expect(stored.statusHistory).toEqual([
      expect.objectContaining({ fromStatus: null, toStatus: 'DELIVERED', changedById: adminId }),
    ]);
    expect(
      stored.stockMovements.map((m) => [m.variantId, m.type, m.quantity, m.createdById]).sort(),
    ).toEqual(
      [
        [watch, 'BOUTIQUE_SALE', -1, adminId],
        [strap, 'BOUTIQUE_SALE', -2, adminId],
      ].sort(),
    );
    expect(await stockOf(watch)).toBe(STOCK.watch - 1);
    expect(await stockOf(strap)).toBe(STOCK.strap - 2);
  });

  it('needs no customer details and validates the phone only when given', async () => {
    const anonymous = await sale({ lines: [{ variantId: strap, quantity: 1 }] });
    expect(anonymous.status).toBe(201);
    expect(anonymous.body.sale).toMatchObject({
      customerName: null,
      customerPhone: null,
      discount: '0',
      total: '1500',
    });

    const blank = await sale({
      lines: [{ variantId: strap, quantity: 1 }],
      customerName: '',
      customerPhone: '',
    });
    expect(blank.status).toBe(201);

    const badPhone = await sale({
      lines: [{ variantId: strap, quantity: 1 }],
      customerPhone: '+33 6 12 34 56 78',
    });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.error.details.map((d: { path: string }) => d.path)).toContain(
      'customerPhone',
    );
  });

  it('refuses client prices, COD, an empty sale, and a discount outside 0…subtotal', async () => {
    const tampered = await sale({ lines: [{ variantId: strap, quantity: 1, unitPrice: '1' }] });
    expect(tampered.status).toBe(400);
    const cod = await sale({ lines: [{ variantId: strap, quantity: 1 }], paymentMethod: 'COD' });
    expect(cod.status).toBe(400);
    expect((await sale({ lines: [] })).status).toBe(400);

    const negative = await sale({ lines: [{ variantId: strap, quantity: 1 }], discount: -1 });
    expect(negative.status).toBe(400);
    const tooMuch = await sale({ lines: [{ variantId: strap, quantity: 1 }], discount: 1500.01 });
    expect(tooMuch.status).toBe(400);
    expect(tooMuch.body.error.code).toBe('INVALID_DISCOUNT');
    const all = await sale({ lines: [{ variantId: strap, quantity: 1 }], discount: 1500 });
    expect(all.status).toBe(201);
    expect(all.body.sale.total).toBe('0');
    expect(await stockOf(strap)).toBe(STOCK.strap - 1);
  });

  it('refuses insufficient stock and inactive variants without touching anything', async () => {
    const short = await sale({
      lines: [
        { variantId: strap, quantity: 1 },
        { variantId: watch, quantity: STOCK.watch + 1 },
      ],
    });
    expect(short.status).toBe(409);
    expect(short.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(short.body.error.details).toEqual([
      { variantId: watch, sku: `${SKU}-WATCH`, availableQuantity: STOCK.watch },
    ]);

    const inactive = await sale({ lines: [{ variantId: retired, quantity: 1 }] });
    expect(inactive.status).toBe(409);
    expect(inactive.body.error.code).toBe('ITEMS_UNAVAILABLE');

    expect(await stockOf(strap)).toBe(STOCK.strap);
    expect(await stockOf(watch)).toBe(STOCK.watch);
    expect(await stockOf(retired)).toBe(STOCK.retired);
    expect(
      await prisma.order.count({ where: { items: { some: { sku: { startsWith: SKU } } } } }),
    ).toBe(0);
  });

  it('treats a retried clientRequestId as the same sale, sequentially and concurrently', async () => {
    const body = {
      clientRequestId: randomUUID(),
      paymentMethod: 'CASH',
      lines: [{ variantId: watch, quantity: 1 }],
    };
    const first = await admin.post('/api/v1/admin/boutique-sales').send(body);
    const retry = await admin.post('/api/v1/admin/boutique-sales').send(body);
    expect([first.status, retry.status]).toEqual([201, 200]);
    expect(retry.body.sale.orderNumber).toBe(first.body.sale.orderNumber);

    const raced = { ...body, clientRequestId: randomUUID() };
    const results = await Promise.all(
      [1, 2, 3].map(() => admin.post('/api/v1/admin/boutique-sales').send(raced)),
    );
    expect(results.every((r) => [200, 201].includes(r.status))).toBe(true);
    expect(new Set(results.map((r) => r.body.sale.orderNumber)).size).toBe(1);

    // Two sales in all, so two units out and two movements.
    expect(await stockOf(watch)).toBe(STOCK.watch - 2);
    expect(
      await prisma.stockMovement.count({
        where: { variantId: watch, type: 'BOUTIQUE_SALE', orderId: { not: null } },
      }),
    ).toBe(2);
  });

  it('never sells the last unit twice when two sales race for it', async () => {
    const results = await Promise.all(
      [1, 2].map(() => sale({ lines: [{ variantId: last, quantity: 1 }] })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(results.find((r) => r.status === 409)!.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(await stockOf(last)).toBe(0);
    expect(
      await prisma.stockMovement.count({
        where: { variantId: last, type: 'BOUTIQUE_SALE', orderId: { not: null } },
      }),
    ).toBe(1);
  });

  it('can only be cancelled (refund), which puts the stock back exactly once', async () => {
    const created = await sale({ lines: [{ variantId: watch, quantity: 2 }] });
    const orderNumber = created.body.sale.orderNumber as string;
    const { id } = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(await stockOf(watch)).toBe(STOCK.watch - 2);

    const detail = await admin.get(`/api/v1/admin/orders/${id}`);
    expect(detail.body.order.allowedTransitions).toEqual(['CANCELLED']);

    for (const status of ['CONFIRMED', 'PROCESSING', 'SHIPPED']) {
      const res = await admin.patch(`/api/v1/admin/orders/${id}/status`).send({ status });
      expect(res.status, status).toBe(409);
    }
    const noReason = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CANCELLED' });
    expect(noReason.status).toBe(400);

    const cancelled = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CANCELLED', note: 'Retour client, remboursé' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'Retour client, remboursé',
      allowedTransitions: [],
    });
    expect(await stockOf(watch)).toBe(STOCK.watch);
    const movements = await prisma.stockMovement.findMany({ where: { orderId: id } });
    expect(movements.map((m) => [m.type, m.quantity]).sort()).toEqual([
      ['BOUTIQUE_SALE', -2],
      ['ORDER_CANCELLED', 2],
    ]);

    const again = await admin
      .patch(`/api/v1/admin/orders/${id}/status`)
      .send({ status: 'CANCELLED', note: 'encore' });
    expect(again.status).toBe(409);
    expect(await stockOf(watch)).toBe(STOCK.watch);
  });
});

describe('boutique variant lookup and access', () => {
  it('finds active variants by exact SKU first, by name, and by brand', async () => {
    const scan = await admin.get(`/api/v1/admin/boutique-sales/variants?search=${SKU}-LAST`);
    expect(scan.status).toBe(200);
    expect(scan.body.variants[0]).toMatchObject({
      id: last,
      sku: `${SKU}-LAST`,
      price: '4000',
      stockQuantity: STOCK.last,
      product: { id: productId, brand: BRAND, imageUrl: null },
    });

    const partial = await admin.get(`/api/v1/admin/boutique-sales/variants?search=${SKU}`);
    const ids = partial.body.variants.map((v: { id: string }) => v.id);
    expect(ids).toEqual(expect.arrayContaining([watch, strap, last]));
    expect(ids).not.toContain(retired);

    const byBrand = await admin.get(
      `/api/v1/admin/boutique-sales/variants?search=${encodeURIComponent('btqtest horlo')}`,
    );
    expect(byBrand.body.variants.map((v: { id: string }) => v.id)).toContain(watch);
    const byName = await admin.get(`/api/v1/admin/boutique-sales/variants?search=Chronographe`);
    expect(byName.body.variants.map((v: { id: string }) => v.id)).toContain(strap);

    expect((await admin.get('/api/v1/admin/boutique-sales/variants?search=')).status).toBe(400);
  });

  it('is admin-only and checks the Origin of state-changing requests', async () => {
    const body = {
      clientRequestId: randomUUID(),
      paymentMethod: 'CASH',
      lines: [{ variantId: strap, quantity: 1 }],
    };
    expect((await request(app).post('/api/v1/admin/boutique-sales').send(body)).status).toBe(401);
    expect(
      (await request(app).get(`/api/v1/admin/boutique-sales/variants?search=${SKU}`)).status,
    ).toBe(401);
    const login = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ username: testUsername(ADMIN), password: TEST_PASSWORD });
    const cookie = (login.headers['set-cookie'] as unknown as string[])[0]!;
    const foreign = await request(app)
      .post('/api/v1/admin/boutique-sales')
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example')
      .send(body);
    expect(foreign.status).toBe(403);
    const ok = await request(app)
      .post('/api/v1/admin/boutique-sales')
      .set('Cookie', cookie)
      .set('Origin', env.CLIENT_ORIGIN)
      .send(body);
    expect(ok.status).toBe(201);
    expect(await stockOf(strap)).toBe(STOCK.strap - 1);
  });
});

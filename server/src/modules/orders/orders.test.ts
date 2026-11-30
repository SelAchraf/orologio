import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { borrowDeliveryRates } from '../../test/delivery-rates.js';
import { deleteTestUsers } from '../../test/users.js';
import { createWebsiteOrder } from './orders.service.js';

const ADMIN = 'orders-admin@test.local';
const PREFIX = 'ord-test';
const WILAYA_HOME_ONLY = 56; // Djanet: home only in this suite
const WILAYA_BOTH = 55; // Touggourt: home + stop desk
const WILAYA_INACTIVE = 54;
const app = createApp();

let admin: Awaited<ReturnType<typeof adminSession>>;
let variantA: string; // 12000.50, stock 5
let variantB: string; // 3000, stock 1
let variantUnpublished: string;

// The order limiter is per IP; tests that exercise validation use their own forwarded address.
let ipCounter = 0;
function post(path: string) {
  ipCounter += 1;
  return request(app).post(path).set('X-Forwarded-For', `10.0.0.${ipCounter}`);
}

const customer = {
  fullName: 'Amine Test',
  phone: '+213 551 23 45 67',
  communeCode: 5501, // Touggourt, wilaya 55
  address: 'Cité 200 logements, bâtiment B, n° 12',
};

async function cleanup() {
  await prisma.order.deleteMany({ where: { customerName: customer.fullName } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.deliveryRate.deleteMany({
    where: { wilayaCode: { in: [WILAYA_HOME_ONLY, WILAYA_BOTH, WILAYA_INACTIVE] } },
  });
}

// Restores the shop's real fees for these wilayas when the suite ends.
let restoreRates: (() => Promise<void>) | undefined;

beforeAll(async () => {
  restoreRates = await borrowDeliveryRates([WILAYA_HOME_ONLY, WILAYA_BOTH, WILAYA_INACTIVE]);
  await cleanup();
  admin = await adminSession(app, ADMIN);

  await admin.put(`/api/v1/admin/delivery-rates/${WILAYA_BOTH}`).send({
    homeFee: 800,
    stopDeskFee: 450,
  });
  await admin.put(`/api/v1/admin/delivery-rates/${WILAYA_HOME_ONLY}`).send({ homeFee: 1200 });
  await admin
    .put(`/api/v1/admin/delivery-rates/${WILAYA_INACTIVE}`)
    .send({ homeFee: 1, isActive: false });

  const p1 = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة أ',
    nameFr: `${PREFIX} Montre A`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: [
      { sku: 'ORDTEST-A', nameAr: 'فولاذ', nameFr: 'Acier', price: '12000.50', stockQuantity: 5 },
      { sku: 'ORDTEST-B', nameAr: 'جلد', nameFr: 'Cuir', price: 3000, stockQuantity: 1 },
    ],
  });
  const bySku = (sku: string) =>
    p1.body.product.variants.find((v: { sku: string }) => v.sku === sku).id as string;
  variantA = bySku('ORDTEST-A');
  variantB = bySku('ORDTEST-B');
  await admin.patch(`/api/v1/admin/products/${p1.body.product.id}`).send({ isPublished: true });

  const p2 = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة ب',
    nameFr: `${PREFIX} Montre brouillon`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: [{ sku: 'ORDTEST-C', nameAr: 'c', nameFr: 'c', price: 500, stockQuantity: 9 }],
  });
  variantUnpublished = p2.body.product.variants[0].id;
});

afterAll(async () => {
  await cleanup();
  await deleteTestUsers(ADMIN);
  await restoreRates?.();
});

describe('order quote', () => {
  it('re-prices items from the database and reports unavailable or short lines', async () => {
    const res = await post('/api/v1/orders/quote').send({
      items: [
        { variantId: variantA, quantity: 2 },
        { variantId: variantB, quantity: 3 },
        { variantId: variantUnpublished, quantity: 1 },
        { variantId: 'does-not-exist', quantity: 1 },
      ],
      delivery: { wilayaCode: WILAYA_BOTH, deliveryType: 'STOP_DESK' },
    });
    expect(res.status).toBe(200);
    const { quote } = res.body;
    expect(quote.unavailableVariantIds).toEqual([variantUnpublished, 'does-not-exist']);
    expect(quote.items).toHaveLength(2);
    expect(quote.items[0]).toMatchObject({
      variantId: variantA,
      unitPrice: '12000.5',
      quantity: 2,
      lineTotal: '24001',
      insufficientStock: false,
      availableQuantity: 5,
    });
    expect(quote.items[1]).toMatchObject({ insufficientStock: true, availableQuantity: 1 });
    expect(quote.subtotal).toBe('33001');
    expect(quote.deliveryFee).toBe('450');
    expect(quote.total).toBe('33451');
    expect(quote.delivery.wilayaNameFr).toBe('Touggourt');
  });

  it('quotes without delivery and rejects an impossible delivery choice', async () => {
    const noDelivery = await post('/api/v1/orders/quote').send({
      items: [{ variantId: variantA, quantity: 1 }],
    });
    expect(noDelivery.body.quote).toMatchObject({
      subtotal: '12000.5',
      deliveryFee: null,
      total: null,
      delivery: null,
    });

    const stopDesk = await post('/api/v1/orders/quote').send({
      items: [{ variantId: variantA, quantity: 1 }],
      delivery: { wilayaCode: WILAYA_HOME_ONLY, deliveryType: 'STOP_DESK' },
    });
    expect(stopDesk.status).toBe(400);
    expect(stopDesk.body.error.details[0].path).toBe('deliveryType');

    const inactive = await post('/api/v1/orders/quote').send({
      items: [{ variantId: variantA, quantity: 1 }],
      delivery: { wilayaCode: WILAYA_INACTIVE, deliveryType: 'HOME' },
    });
    expect(inactive.status).toBe(400);
    expect(inactive.body.error.details[0].path).toBe('wilayaCode');
  });
});

describe('website order creation', () => {
  const valid = () => ({
    clientRequestId: randomUUID(),
    items: [
      { variantId: variantA, quantity: 2 },
      { variantId: variantB, quantity: 1 },
    ],
    customer,
    delivery: { wilayaCode: WILAYA_BOTH, deliveryType: 'HOME' },
  });

  it('creates a PENDING COD order with server-computed snapshots and totals', async () => {
    const res = await post('/api/v1/orders').send(valid());
    expect(res.status).toBe(201);
    const { order } = res.body;
    expect(order.orderNumber).toMatch(/^ORO-[A-Z2-9]{8}$/);
    expect(order).toMatchObject({
      status: 'PENDING',
      paymentMethod: 'COD',
      customerName: 'Amine Test',
      customerPhone: '0551234567',
      wilayaCode: WILAYA_BOTH,
      wilayaName: 'Touggourt',
      commune: 'Touggourt',
      communeCode: 5501,
      address: customer.address,
      deliveryType: 'HOME',
      subtotal: '27001',
      deliveryFee: '800',
      total: '27801',
    });
    expect(order.id).toBeUndefined();
    expect(order.items).toHaveLength(2);
    expect(order.items[0]).toMatchObject({
      productNameFr: `${PREFIX} Montre A`,
      variantNameFr: 'Acier',
      sku: 'ORDTEST-A',
      unitPrice: '12000.5',
      quantity: 2,
      lineTotal: '24001',
    });

    const stored = await prisma.order.findUnique({
      where: { orderNumber: order.orderNumber },
      include: { statusHistory: true, stockMovements: true },
    });
    expect(stored?.source).toBe('WEBSITE');
    expect(stored?.statusHistory).toHaveLength(1);
    expect(stored?.statusHistory[0]).toMatchObject({ fromStatus: null, toStatus: 'PENDING' });
    // Pending orders never touch stock (D-018).
    expect(stored?.stockMovements).toHaveLength(0);
    const variant = await prisma.productVariant.findUnique({ where: { id: variantA } });
    expect(variant?.stockQuantity).toBe(5);
  });

  it('ignores client-supplied prices and totals (price tampering)', async () => {
    const tampered = {
      ...valid(),
      items: [{ variantId: variantA, quantity: 1, unitPrice: '1' }],
      total: '1',
    };
    const res = await post('/api/v1/orders').send(tampered);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid Algerian addresses and phones', async () => {
    const phone = await post('/api/v1/orders').send({
      ...valid(),
      customer: { ...customer, phone: '+33 6 12 34 56 78' },
    });
    expect(phone.status).toBe(400);
    expect(phone.body.error.details.map((d: { path: string }) => d.path)).toContain(
      'customer.phone',
    );

    const wilaya = await post('/api/v1/orders').send({
      ...valid(),
      delivery: { wilayaCode: 99, deliveryType: 'HOME' },
    });
    expect(wilaya.status).toBe(400);

    const noRate = await post('/api/v1/orders').send({
      ...valid(),
      customer: { ...customer, communeCode: 5401 }, // a commune of that wilaya
      delivery: { wilayaCode: WILAYA_INACTIVE, deliveryType: 'HOME' },
    });
    expect(noRate.status).toBe(400);
    expect(noRate.body.error.details[0].path).toBe('wilayaCode');

    const stopDesk = await post('/api/v1/orders').send({
      ...valid(),
      customer: { ...customer, communeCode: 5601 },
      delivery: { wilayaCode: WILAYA_HOME_ONLY, deliveryType: 'STOP_DESK' },
    });
    expect(stopDesk.status).toBe(400);
    expect(stopDesk.body.error.details[0].path).toBe('deliveryType');

    const address = await post('/api/v1/orders').send({
      ...valid(),
      customer: { ...customer, address: 'x'.repeat(501) },
    });
    expect(address.status).toBe(400);
  });

  it('makes the address optional for home delivery and never keeps one for stop desk (D-051)', async () => {
    const { address: _address, ...noAddress } = customer;
    const home = await post('/api/v1/orders').send({ ...valid(), customer: noAddress });
    expect(home.status).toBe(201);
    expect(home.body.order).toMatchObject({ deliveryType: 'HOME', address: null });
    const blank = await post('/api/v1/orders').send({
      ...valid(),
      customer: { ...customer, address: '   ' },
    });
    expect(blank.status).toBe(201);
    expect(blank.body.order.address).toBeNull();

    const stopDesk = { wilayaCode: WILAYA_BOTH, deliveryType: 'STOP_DESK' };
    const created = await post('/api/v1/orders').send({
      ...valid(),
      customer: noAddress,
      delivery: stopDesk,
    });
    expect(created.status).toBe(201);
    expect(created.body.order).toMatchObject({ deliveryType: 'STOP_DESK', address: null });

    // An address sent with a stop-desk order is dropped, not stored.
    const withAddress = await post('/api/v1/orders').send({ ...valid(), delivery: stopDesk });
    expect(withAddress.status).toBe(201);
    expect(withAddress.body.order.address).toBeNull();
  });

  it('accepts only a commune of the selected wilaya (D-051)', async () => {
    for (const communeCode of [101 /* Adrar, wilaya 1 */, 999999]) {
      const res = await post('/api/v1/orders').send({
        ...valid(),
        customer: { ...customer, communeCode },
      });
      expect(res.status, String(communeCode)).toBe(400);
      expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(
        'customer.communeCode',
      );
    }
    const asName = await post('/api/v1/orders').send({
      ...valid(),
      customer: { ...customer, communeCode: 'Touggourt' },
    });
    expect(asName.status).toBe(400);
  });

  it('still requires every customer and delivery field for website orders (D-034)', async () => {
    // API boundary: each delivery field is mandatory, and the counter-only IN_STORE type is refused.
    for (const field of ['fullName', 'phone', 'communeCode'] as const) {
      const { [field]: _omitted, ...rest } = customer;
      const res = await post('/api/v1/orders').send({ ...valid(), customer: rest });
      expect(res.status, field).toBe(400);
    }
    const { delivery: _delivery, ...noDelivery } = valid();
    expect((await post('/api/v1/orders').send(noDelivery)).status).toBe(400);
    const inStore = await post('/api/v1/orders').send({
      ...valid(),
      delivery: { wilayaCode: WILAYA_BOTH, deliveryType: 'IN_STORE' },
    });
    expect(inStore.status).toBe(400);

    // Service: even past the schema, an address on a stop-desk order and a commune of another
    // wilaya are refused.
    for (const bad of [
      { address: 'Rue 1', deliveryType: 'STOP_DESK' as const },
      { address: customer.address, deliveryType: 'HOME' as const, communeCode: 101 },
    ]) {
      await expect(
        createWebsiteOrder({
          ...valid(),
          customer: { ...customer, phone: '0551234567', ...bad },
          delivery: { wilayaCode: WILAYA_BOTH, deliveryType: bad.deliveryType },
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    }

    // Database: the CHECK constraints reject a website order without its delivery snapshot, and
    // an IN_STORE type outside the boutique channel.
    const base = {
      source: 'WEBSITE' as const,
      customerName: customer.fullName,
      customerPhone: '0551234567',
      wilayaCode: WILAYA_BOTH,
      wilayaName: 'Touggourt',
      commune: 'Touggourt',
      address: customer.address,
      deliveryType: 'HOME' as const,
      subtotal: 0,
      deliveryFee: 0,
      total: 0,
    };
    // D-051: the address is optional, for home delivery as for stop desk.
    await expect(
      prisma.order.create({ data: { ...base, orderNumber: 'ORO-CHKADDR1', address: null } }),
    ).resolves.toMatchObject({ address: null });
    await prisma.order.delete({ where: { orderNumber: 'ORO-CHKADDR1' } });
    await expect(
      prisma.order.create({
        data: { ...base, orderNumber: 'ORO-CHKADDR4', address: null, deliveryType: 'STOP_DESK' },
      }),
    ).resolves.toMatchObject({ address: null });
    await prisma.order.delete({ where: { orderNumber: 'ORO-CHKADDR4' } });
    await expect(
      prisma.order.create({ data: { ...base, orderNumber: 'ORO-CHKADDR2', wilayaCode: null } }),
    ).rejects.toThrow();
    await expect(
      prisma.order.create({
        data: { ...base, orderNumber: 'ORO-CHKADDR3', deliveryType: 'IN_STORE' },
      }),
    ).rejects.toThrow();
  });

  it('refuses unavailable items and quantities above stock', async () => {
    const unpublished = await post('/api/v1/orders').send({
      ...valid(),
      items: [{ variantId: variantUnpublished, quantity: 1 }],
    });
    expect(unpublished.status).toBe(409);
    expect(unpublished.body.error.code).toBe('ITEMS_UNAVAILABLE');
    expect(unpublished.body.error.details).toEqual([{ variantId: variantUnpublished }]);

    const short = await post('/api/v1/orders').send({
      ...valid(),
      items: [{ variantId: variantB, quantity: 2 }],
    });
    expect(short.status).toBe(409);
    expect(short.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(short.body.error.details).toEqual([{ variantId: variantB, availableQuantity: 1 }]);

    const duplicateLines = await post('/api/v1/orders').send({
      ...valid(),
      items: [
        { variantId: variantA, quantity: 1 },
        { variantId: variantA, quantity: 1 },
      ],
    });
    expect(duplicateLines.status).toBe(400);
  });

  it('treats a repeated clientRequestId as the same order, even when submitted concurrently', async () => {
    const payload = valid();
    const first = await post('/api/v1/orders').send(payload);
    expect(first.status).toBe(201);
    const again = await post('/api/v1/orders').send(payload);
    expect(again.status).toBe(200);
    expect(again.body.order.orderNumber).toBe(first.body.order.orderNumber);

    const racePayload = valid();
    const results = await Promise.all(
      Array.from({ length: 4 }, () => post('/api/v1/orders').send(racePayload)),
    );
    const numbers = new Set(results.map((r) => r.body.order?.orderNumber));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 200, 201]);
    expect(numbers.size).toBe(1);
    const count = await prisma.order.count({
      where: { clientRequestId: racePayload.clientRequestId },
    });
    expect(count).toBe(1);
  });

  it('rate-limits order submissions per client', async () => {
    const ip = '10.9.9.9';
    let last = 0;
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post('/api/v1/orders')
        .set('X-Forwarded-For', ip)
        .send({ ...valid(), items: [{ variantId: variantUnpublished, quantity: 1 }] });
      last = res.status;
    }
    expect(last).toBe(429);
  });
});

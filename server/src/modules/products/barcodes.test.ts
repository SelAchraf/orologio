import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'barcodes-admin@test.local';
const PREFIX = 'bc-test';
const SKU = 'BCTEST';
const app = createApp();

let admin: Awaited<ReturnType<typeof adminSession>>;
let productId: string;
let steel: string;
let leather: string;
let retired: string;

/** GS1 check digit for the given digits (without the check digit). */
function withCheckDigit(body: string) {
  let sum = 0;
  for (let i = body.length - 1, weight = 3; i >= 0; i--, weight = 4 - weight) {
    sum += Number(body[i]) * weight;
  }
  return body + String((10 - (sum % 10)) % 10);
}
/** A valid EAN-13 in the 2990417… range, reserved to these tests. */
const ean = (n: number) => withCheckDigit(`2990417${String(n).padStart(5, '0')}`);
/** A valid EAN-13 starting with 0, so its 12-digit UPC-A form scans too. */
const upcEan = (n: number) => withCheckDigit(`0990417${String(n).padStart(5, '0')}`);

const AZERTY: Record<string, string> = {
  '1': '&',
  '2': 'é',
  '3': '"',
  '4': "'",
  '5': '(',
  '6': '-',
  '7': 'è',
  '8': '_',
  '9': 'ç',
  '0': 'à',
};
const asAzerty = (digits: string) => [...digits].map((d) => AZERTY[d]).join('');

const url = (variantId: string, barcodeId?: string) =>
  `/api/v1/admin/products/${productId}/variants/${variantId}/barcodes${barcodeId ? `/${barcodeId}` : ''}`;
const search = (term: string) =>
  admin.get(`/api/v1/admin/boutique-sales/variants?search=${encodeURIComponent(term)}`);

async function cleanup() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
}

function product(suffix: string, variants: Record<string, unknown>[]) {
  return {
    nameAr: 'ساعة',
    nameFr: `${PREFIX} Montre ${suffix}`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: variants.map((v, i) => ({
      nameAr: 'نسخة',
      nameFr: `Version ${i}`,
      price: 1000,
      stockQuantity: 2,
      ...v,
    })),
  };
}

beforeAll(async () => {
  await cleanup();
  admin = await adminSession(app, ADMIN);
  const res = await admin
    .post('/api/v1/admin/products')
    .send(
      product('main', [
        { sku: `${SKU}-STEEL`, barcodes: [` ${ean(1)}\r\n`, asAzerty(ean(2))] },
        { sku: `${SKU}-LEATHER` },
        { sku: `${SKU}-OLD`, barcodes: [ean(3)] },
      ]),
    );
  expect(res.status).toBe(201);
  productId = res.body.product.id;
  const bySku = (sku: string) =>
    res.body.product.variants.find((v: { sku: string }) => v.sku === sku).id as string;
  steel = bySku(`${SKU}-STEEL`);
  leather = bySku(`${SKU}-LEATHER`);
  retired = bySku(`${SKU}-OLD`);
  await prisma.productVariant.update({ where: { id: retired }, data: { isActive: false } });
});

afterAll(async () => {
  await cleanup();
  await deleteTestUsers(ADMIN);
});

describe('variant barcodes (D-043)', () => {
  it('creates a product with normalized barcodes and returns them in the admin payload', async () => {
    const res = await admin.get(`/api/v1/admin/products/${productId}`);
    const v = res.body.product.variants.find((x: { id: string }) => x.id === steel);
    expect(v.barcodes.map((b: { code: string }) => b.code)).toEqual([ean(1), ean(2)]);
    const stored = await prisma.variantBarcode.findFirstOrThrow({ where: { code: ean(1) } });
    expect(stored.createdById).not.toBeNull();
  });

  it('adds and deletes a barcode on an existing variant', async () => {
    const added = await admin.post(url(leather)).send({ code: ean(10) });
    expect(added.status).toBe(201);
    expect(added.body.barcode).toMatchObject({ code: ean(10) });
    expect(added.body.barcode.id).toBeTruthy();
    expect(added.body.barcode.createdAt).toBeTruthy();

    // Deleting through another variant's URL is a 404 and leaves it in place.
    const wrong = await admin.delete(url(steel, added.body.barcode.id));
    expect(wrong.status).toBe(404);
    const deleted = await admin.delete(url(leather, added.body.barcode.id));
    expect(deleted.status).toBe(204);
    expect(await prisma.variantBarcode.count({ where: { code: ean(10) } })).toBe(0);
  });

  it('refuses an invalid barcode with its reason', async () => {
    const bad = await admin.post(url(leather)).send({ code: '4006381333932' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_BARCODE');
    expect(bad.body.error.details.reason).toBe('INVALID_CHECK_DIGIT');
    const chars = await admin.post(url(leather)).send({ code: 'AB#12' });
    expect(chars.body.error.details.reason).toBe('INVALID_CHARACTERS');
  });

  it("refuses another variant's barcode and another variant's SKU, naming the owner", async () => {
    const taken = await admin.post(url(leather)).send({ code: ean(1) });
    expect(taken.status).toBe(409);
    expect(taken.body.error).toMatchObject({
      code: 'BARCODE_IN_USE',
      details: { sku: `${SKU}-STEEL`, productNameFr: `${PREFIX} Montre main` },
    });
    const sku = await admin.post(url(leather)).send({ code: `${SKU.toLowerCase()}-steel` });
    expect(sku.status).toBe(409);
    expect(sku.body.error).toMatchObject({
      code: 'BARCODE_IN_USE',
      details: { sku: `${SKU}-STEEL`, productNameAr: 'ساعة' },
    });
  });

  it("refuses a SKU equal to another variant's barcode", async () => {
    const added = await admin
      .post(`/api/v1/admin/products/${productId}/variants`)
      .send({ sku: ean(1), nameAr: 'ب', nameFr: 'Bis', price: 10 });
    expect(added.status).toBe(409);
    expect(added.body.error.details).toMatchObject({ sku: `${SKU}-STEEL` });
    const renamed = await admin
      .patch(`/api/v1/admin/products/${productId}/variants/${leather}`)
      .send({ sku: ean(2) });
    expect(renamed.status).toBe(409);
    // Its own barcode is not a clash.
    const own = await admin
      .patch(`/api/v1/admin/products/${productId}/variants/${steel}`)
      .send({ sku: ean(1) });
    expect(own.status).toBe(200);
    await admin
      .patch(`/api/v1/admin/products/${productId}/variants/${steel}`)
      .send({ sku: `${SKU}-STEEL` });
  });

  it('gives one 201 and one 409 for two concurrent adds of the same code', async () => {
    const [a, b] = await Promise.all([
      admin.post(url(leather)).send({ code: ean(20) }),
      admin.post(url(steel)).send({ code: ean(20) }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect([a.body, b.body].find((r) => r.error)?.error.code).toBe('BARCODE_IN_USE');
    expect(await prisma.variantBarcode.count({ where: { code: ean(20) } })).toBe(1);
  });

  it('creates nothing when one barcode of a new product is bad or duplicated', async () => {
    const bad = await admin.post('/api/v1/admin/products').send(
      product('atomic', [
        { sku: `${SKU}-AT-1`, barcodes: [ean(30)] },
        { sku: `${SKU}-AT-2`, barcodes: ['4006381333932'] },
      ]),
    );
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_BARCODE');
    const dup = await admin.post('/api/v1/admin/products').send(
      product('atomic', [
        { sku: `${SKU}-AT-1`, barcodes: [ean(30)] },
        { sku: `${SKU}-AT-2`, barcodes: [asAzerty(ean(30))] },
      ]),
    );
    expect(dup.status).toBe(400);
    const used = await admin
      .post('/api/v1/admin/products')
      .send(product('atomic', [{ sku: `${SKU}-AT-1`, barcodes: [ean(30), ean(3)] }]));
    expect(used.status).toBe(409);
    expect(used.body.error.code).toBe('BARCODE_IN_USE');
    expect(await prisma.product.count({ where: { slug: `${PREFIX}-montre-atomic` } })).toBe(0);
    expect(await prisma.variantBarcode.count({ where: { code: ean(30) } })).toBe(0);
  });

  it('finds a variant by barcode in the boutique search, from AZERTY input or UPC-A', async () => {
    await admin.post(url(leather)).send({ code: upcEan(40) });

    const azerty = await search(asAzerty(ean(2)));
    expect(azerty.status).toBe(200);
    expect(azerty.body.variants[0]).toMatchObject({ id: steel, matchedBy: 'BARCODE' });
    expect(azerty.body.variants[0].barcodes).toBeUndefined();

    const upc = await search(upcEan(40).slice(1));
    expect(upc.body.variants[0]).toMatchObject({ id: leather, matchedBy: 'BARCODE' });

    const bySku = await search(`${SKU}-leather`);
    expect(bySku.body.variants[0]).toMatchObject({ id: leather, matchedBy: 'SKU' });

    const byText = await search(`${PREFIX} Montre main`);
    expect(byText.body.variants.every((v: { matchedBy: string }) => v.matchedBy === 'TEXT')).toBe(
      true,
    );
  });

  it("does not return an inactive variant's barcode", async () => {
    const res = await search(ean(3));
    expect(res.body.variants).toEqual([]);
  });

  it('finds a variant by barcode in the inventory search', async () => {
    const res = await admin.get(`/api/v1/admin/inventory?search=${ean(1)}`);
    expect(res.status).toBe(200);
    expect(res.body.variants[0]).toMatchObject({ id: steel, matchedBy: 'BARCODE' });
  });

  it('finds the product in the admin products search by barcode, SKU or name', async () => {
    const ids = async (term: string) => {
      const res = await admin.get(`/api/v1/admin/products?search=${encodeURIComponent(term)}`);
      expect(res.status).toBe(200);
      return res.body.products.map((p: { id: string }) => p.id);
    };
    expect(await ids(ean(1))).toContain(productId);
    expect(await ids(asAzerty(ean(2)))).toContain(productId);
    expect(await ids(` ${ean(1).slice(3, 10)} `)).toContain(productId);
    expect(await ids(upcEan(40).slice(1))).toContain(productId);
    expect(await ids(`${SKU}-steel`)).toContain(productId);
    expect(await ids(`${PREFIX} Montre main`)).toContain(productId);
    expect(await ids(ean(99))).not.toContain(productId);
  });

  it('deletes barcodes with their variant', async () => {
    const res = await admin.post(`/api/v1/admin/products/${productId}/variants`).send({
      sku: `${SKU}-TEMP`,
      nameAr: 'مؤقت',
      nameFr: 'Temp',
      price: 10,
      barcodes: [ean(50)],
    });
    expect(res.status).toBe(201);
    const temp = res.body.product.variants.find((v: { sku: string }) => v.sku === `${SKU}-TEMP`);
    expect(temp.barcodes).toEqual([{ id: expect.any(String), code: ean(50) }]);
    const deleted = await admin.delete(`/api/v1/admin/products/${productId}/variants/${temp.id}`);
    expect(deleted.status).toBe(200);
    expect(await prisma.variantBarcode.count({ where: { code: ean(50) } })).toBe(0);
  });

  it('never shows barcodes in the storefront API', async () => {
    await prisma.product.update({ where: { id: productId }, data: { isPublished: true } });
    const res = await admin.get(`/api/v1/products/${PREFIX}-montre-main`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain(ean(1));
    await prisma.product.update({ where: { id: productId }, data: { isPublished: false } });
  });
});

describe('migration data step (D-043)', () => {
  const dir = join(import.meta.dirname, '../../../prisma/migrations');
  const file = readdirSync(dir).find((d) => d.endsWith('_variant_barcodes'))!;
  const sql = readFileSync(join(dir, file, 'migration.sql'), 'utf8');
  const step = sql.slice(
    sql.indexOf('-- barcode-data-step:begin'),
    sql.indexOf('-- barcode-data-step:end'),
  );

  it('copies only valid numeric SKUs, normalized, and leaves SKUs unchanged', async () => {
    const skus = {
      ean13: ean(60),
      upc: upcEan(61).slice(1),
      ean8: withCheckDigit('2990417'),
      badCheck: ean(62).slice(0, 12) + String((Number(ean(62)[12]) + 1) % 10),
      wrongLength: '2990417000',
      alpha: `${SKU}-MIG`,
    };
    const rollback = new Error('rollback');
    let copied: { code: string; sku: string }[] = [];
    let after: string[] = [];
    await prisma
      .$transaction(async (tx) => {
        await tx.product.create({
          data: {
            slug: `${PREFIX}-migration`,
            nameAr: 'م',
            nameFr: 'Migration',
            descriptionAr: 'و',
            descriptionFr: 'D',
            variants: {
              create: Object.values(skus).map((sku) => ({
                sku,
                nameAr: 'ن',
                nameFr: sku,
                price: 1,
              })),
            },
          },
        });
        await tx.$executeRawUnsafe(step);
        copied = (
          await tx.variantBarcode.findMany({
            where: { variant: { product: { slug: `${PREFIX}-migration` } } },
            select: { code: true, variant: { select: { sku: true } } },
          })
        ).map((b) => ({ code: b.code, sku: b.variant.sku }));
        after = (
          await tx.productVariant.findMany({
            where: { product: { slug: `${PREFIX}-migration` } },
            select: { sku: true },
          })
        ).map((v) => v.sku);
        throw rollback;
      })
      .catch((err: unknown) => {
        if (err !== rollback) throw err;
      });

    expect(copied.sort((a, b) => a.code.localeCompare(b.code))).toEqual(
      [
        { code: skus.ean13, sku: skus.ean13 },
        { code: `0${skus.upc}`, sku: skus.upc },
        { code: skus.ean8, sku: skus.ean8 },
      ].sort((a, b) => a.code.localeCompare(b.code)),
    );
    expect(after.sort()).toEqual(Object.values(skus).sort());
  });
});

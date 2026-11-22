import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const ADMIN = 'products-admin@test.local';
const PREFIX = 'prod-test';
const SKU = 'PRODTEST';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let brandId: string;
let categoryId: string;
/** Products featured outside this file; set aside while it runs so the 8-slot limit is predictable. */
let otherFeaturedIds: string[] = [];

async function cleanup() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.brand.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
}

function baseProduct(suffix: string, overrides: Record<string, unknown> = {}) {
  return {
    nameAr: `ساعة ${suffix}`,
    nameFr: `${PREFIX} Montre ${suffix}`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    gender: 'MEN',
    brandId,
    categoryIds: [categoryId],
    variants: [
      {
        sku: `${SKU}-${suffix}-A`,
        nameAr: 'فولاذ',
        nameFr: 'Acier',
        price: '45000',
        stockQuantity: 3,
      },
      {
        sku: `${SKU}-${suffix}-B`,
        nameAr: 'جلد',
        nameFr: 'Cuir',
        price: 39999.5,
        stockQuantity: 0,
        isDefault: true,
      },
    ],
    ...overrides,
  };
}

beforeAll(async () => {
  await cleanup();
  const others = await prisma.product.findMany({
    where: { isFeatured: true },
    select: { id: true },
  });
  otherFeaturedIds = others.map((p) => p.id);
  await prisma.product.updateMany({
    where: { id: { in: otherFeaturedIds } },
    data: { isFeatured: false },
  });
  admin = await adminSession(app, ADMIN);
  const brand = await admin.post('/api/v1/admin/brands').send({ name: `${PREFIX} Brand` });
  brandId = brand.body.brand.id;
  const category = await admin
    .post('/api/v1/admin/categories')
    .send({ nameAr: 'فئة', nameFr: `${PREFIX} Category` });
  categoryId = category.body.category.id;
});

afterAll(async () => {
  await cleanup();
  await prisma.product.updateMany({
    where: { id: { in: otherFeaturedIds } },
    data: { isFeatured: true },
  });
  await deleteTestUsers(ADMIN);
});

describe('admin products', () => {
  it('creates a product with variants, categories and brand; prices are decimal strings', async () => {
    const res = await admin.post('/api/v1/admin/products').send(baseProduct('create'));
    expect(res.status).toBe(201);
    const p = res.body.product;
    expect(p.slug).toBe(`${PREFIX}-montre-create`);
    expect(p.isPublished).toBe(false);
    expect(p.brand).toMatchObject({ id: brandId });
    expect(p.categories).toEqual([expect.objectContaining({ id: categoryId })]);
    expect(p.variants).toHaveLength(2);
    expect(p.variants.map((v: { price: string }) => v.price)).toEqual(['45000', '39999.5']);
    const defaults = p.variants.filter((v: { isDefault: boolean }) => v.isDefault);
    expect(defaults).toHaveLength(1);
    expect(defaults[0].sku).toBe(`${SKU}-create-B`);
  });

  it('requires at least one variant and rejects duplicate or taken SKUs', async () => {
    const none = await admin
      .post('/api/v1/admin/products')
      .send(baseProduct('none', { variants: [] }));
    expect(none.status).toBe(400);

    const dupInput = await admin.post('/api/v1/admin/products').send(
      baseProduct('dup', {
        variants: [
          { sku: 'SAME', nameAr: 'a', nameFr: 'a', price: 1 },
          { sku: 'SAME', nameAr: 'b', nameFr: 'b', price: 2 },
        ],
      }),
    );
    expect(dupInput.status).toBe(400);

    const taken = await admin.post('/api/v1/admin/products').send(
      baseProduct('taken', {
        variants: [{ sku: `${SKU}-create-A`, nameAr: 'a', nameFr: 'a', price: 1 }],
      }),
    );
    expect(taken.status).toBe(409);
  });

  it('rejects unknown brand or category ids and bad prices', async () => {
    const badBrand = await admin
      .post('/api/v1/admin/products')
      .send(baseProduct('badbrand', { brandId: 'nope' }));
    expect(badBrand.status).toBe(400);
    expect(badBrand.body.error.details[0].path).toBe('brandId');

    const badCat = await admin
      .post('/api/v1/admin/products')
      .send(baseProduct('badcat', { categoryIds: ['nope'] }));
    expect(badCat.status).toBe(400);

    const badPrice = await admin.post('/api/v1/admin/products').send(
      baseProduct('badprice', {
        variants: [{ sku: 'X1', nameAr: 'a', nameFr: 'a', price: '12.345' }],
      }),
    );
    expect(badPrice.status).toBe(400);
  });

  it('updates fields and replaces categories; publishing needs an active variant', async () => {
    const created = await admin.post('/api/v1/admin/products').send(baseProduct('update'));
    const id = created.body.product.id as string;

    const updated = await admin.patch(`/api/v1/admin/products/${id}`).send({
      gender: 'WOMEN',
      isFeatured: true,
      categoryIds: [],
      brandId: null,
      isPublished: true,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.product).toMatchObject({
      gender: 'WOMEN',
      isFeatured: true,
      categories: [],
      brand: null,
      isPublished: true,
    });
    expect(updated.body.product.publishedAt).not.toBeNull();

    // Deactivate both variants, unpublish, then publishing again must fail.
    for (const v of updated.body.product.variants) {
      await admin.patch(`/api/v1/admin/products/${id}/variants/${v.id}`).send({ isActive: false });
    }
    await admin.patch(`/api/v1/admin/products/${id}`).send({ isPublished: false });
    const republish = await admin.patch(`/api/v1/admin/products/${id}`).send({ isPublished: true });
    expect(republish.status).toBe(409);
  });

  it('manages variants: add, update (not stock), keep one default, refuse deleting the last', async () => {
    const created = await admin.post('/api/v1/admin/products').send(
      baseProduct('variants', {
        variants: [{ sku: `${SKU}-variants-A`, nameAr: 'a', nameFr: 'a', price: 100 }],
      }),
    );
    const id = created.body.product.id as string;
    expect(created.body.product.variants[0].isDefault).toBe(true);

    const last = await admin.delete(
      `/api/v1/admin/products/${id}/variants/${created.body.product.variants[0].id}`,
    );
    expect(last.status).toBe(409);

    const added = await admin
      .post(`/api/v1/admin/products/${id}/variants`)
      .send({ sku: `${SKU}-variants-B`, nameAr: 'b', nameFr: 'b', price: '200', isDefault: true });
    expect(added.status).toBe(201);
    const defaults = added.body.product.variants.filter((v: { isDefault: boolean }) => v.isDefault);
    expect(defaults.map((v: { sku: string }) => v.sku)).toEqual([`${SKU}-variants-B`]);

    const bId = defaults[0].id as string;
    const stockAttempt = await admin
      .patch(`/api/v1/admin/products/${id}/variants/${bId}`)
      .send({ stockQuantity: 50 });
    expect(stockAttempt.status).toBe(400);

    const priced = await admin
      .patch(`/api/v1/admin/products/${id}/variants/${bId}`)
      .send({ price: 250 });
    expect(priced.body.product.variants.find((v: { id: string }) => v.id === bId).price).toBe(
      '250',
    );

    const removed = await admin.delete(`/api/v1/admin/products/${id}/variants/${bId}`);
    expect(removed.status).toBe(200);
    expect(removed.body.product.variants).toHaveLength(1);
    expect(removed.body.product.variants[0].isDefault).toBe(true);
  });

  it('lists with filters and pagination, and deletes a product', async () => {
    const list = await admin.get(`/api/v1/admin/products?search=${PREFIX}&pageSize=2&page=1`);
    expect(list.status).toBe(200);
    expect(list.body.products.length).toBeLessThanOrEqual(2);
    expect(list.body.meta).toMatchObject({ page: 1, pageSize: 2 });
    expect(list.body.meta.total).toBeGreaterThanOrEqual(3);

    const created = await admin.post('/api/v1/admin/products').send(baseProduct('delete'));
    const del = await admin.delete(`/api/v1/admin/products/${created.body.product.id}`);
    expect(del.status).toBe(204);
  });

  it('filters by featured and refuses to feature more than 8 products', async () => {
    const before = await admin.get('/api/v1/admin/products?pageSize=1');
    expect(before.body.featured.max).toBe(8);
    const free = 8 - (before.body.featured.count as number);
    expect(free).toBeGreaterThan(0);

    const featuredIds: string[] = [];
    for (let i = 0; i < free; i++) {
      const res = await admin
        .post('/api/v1/admin/products')
        .send(baseProduct(`feat${i}`, { isFeatured: true }));
      expect(res.status).toBe(201);
      featuredIds.push(res.body.product.id);
    }

    // A ninth one is refused, on create and on update.
    const ninth = await admin
      .post('/api/v1/admin/products')
      .send(baseProduct('feat-extra', { isFeatured: true }));
    expect(ninth.status).toBe(409);
    expect(ninth.body.error.code).toBe('FEATURED_LIMIT');
    const plain = await admin.post('/api/v1/admin/products').send(baseProduct('feat-plain'));
    expect(plain.status).toBe(201);
    const plainId = plain.body.product.id as string;
    const promote = await admin
      .patch(`/api/v1/admin/products/${plainId}`)
      .send({ isFeatured: true });
    expect(promote.status).toBe(409);
    expect(promote.body.error.code).toBe('FEATURED_LIMIT');

    // Editing a product that is already featured still works at the limit.
    const edit = await admin
      .patch(`/api/v1/admin/products/${featuredIds[0]}`)
      .send({ isFeatured: true, nameFr: `${PREFIX} Montre renamed` });
    expect(edit.status).toBe(200);

    const onlyFeatured = await admin.get(
      `/api/v1/admin/products?search=${PREFIX}&isFeatured=true&pageSize=100`,
    );
    expect(onlyFeatured.status).toBe(200);
    expect(onlyFeatured.body.featured).toEqual({ count: 8, max: 8 });
    expect(onlyFeatured.body.meta.total).toBe(8);
    expect(onlyFeatured.body.products.every((p: { isFeatured: boolean }) => p.isFeatured)).toBe(
      true,
    );
    const notFeatured = await admin.get(
      `/api/v1/admin/products?search=${PREFIX}&isFeatured=false&pageSize=100`,
    );
    const notFeaturedIds = notFeatured.body.products.map((p: { id: string }) => p.id);
    expect(notFeaturedIds).toContain(plainId);
    expect(notFeatured.body.products.some((p: { isFeatured: boolean }) => p.isFeatured)).toBe(
      false,
    );

    // Freeing a slot lets another product in.
    const unfeature = await admin
      .patch(`/api/v1/admin/products/${featuredIds[0]}`)
      .send({ isFeatured: false });
    expect(unfeature.status).toBe(200);
    const retry = await admin.patch(`/api/v1/admin/products/${plainId}`).send({ isFeatured: true });
    expect(retry.status).toBe(200);
    expect(retry.body.product.isFeatured).toBe(true);
  });
});

describe('public products', () => {
  let publishedSlug: string;

  beforeAll(async () => {
    const created = await admin.post('/api/v1/admin/products').send(baseProduct('public'));
    publishedSlug = created.body.product.slug;
    await admin
      .patch(`/api/v1/admin/products/${created.body.product.id}`)
      .send({ isPublished: true });
    // An unpublished product must never appear publicly.
    await admin.post('/api/v1/admin/products').send(baseProduct('hidden'));
  });

  it('shows only published products with derived priceFrom and inStock', async () => {
    const res = await request(app).get(`/api/v1/products?search=${PREFIX}`);
    expect(res.status).toBe(200);
    const slugs = res.body.products.map((p: { slug: string }) => p.slug);
    expect(slugs).toContain(publishedSlug);
    expect(slugs).not.toContain(`${PREFIX}-montre-hidden`);
    const item = res.body.products.find((p: { slug: string }) => p.slug === publishedSlug);
    expect(item.priceFrom).toBe('39999.5');
    expect(item.inStock).toBe(true);
    expect(item.isPublished).toBeUndefined();
  });

  it('filters by category, brand, gender, price range and stock', async () => {
    const byCategory = await request(app).get(`/api/v1/products?category=${PREFIX}-category`);
    expect(byCategory.body.products.map((p: { slug: string }) => p.slug)).toContain(publishedSlug);

    // The public category list counts the same published products.
    const categories = await request(app).get('/api/v1/categories');
    const listed = categories.body.categories.find(
      (c: { slug: string }) => c.slug === `${PREFIX}-category`,
    );
    expect(listed.productCount).toBe(byCategory.body.meta.total);
    expect(listed).not.toHaveProperty('_count');

    const byBrand = await request(app).get(`/api/v1/products?brand=${PREFIX}-brand&gender=MEN`);
    expect(byBrand.body.products.map((p: { slug: string }) => p.slug)).toContain(publishedSlug);

    const women = await request(app).get(`/api/v1/products?brand=${PREFIX}-brand&gender=WOMEN`);
    expect(women.body.products).toHaveLength(0);

    const tooExpensive = await request(app).get(
      `/api/v1/products?brand=${PREFIX}-brand&minPrice=50000`,
    );
    expect(tooExpensive.body.products).toHaveLength(0);

    const inRange = await request(app).get(
      `/api/v1/products?brand=${PREFIX}-brand&minPrice=40000&maxPrice=46000`,
    );
    expect(inRange.body.products).toHaveLength(1);

    const inStock = await request(app).get(`/api/v1/products?brand=${PREFIX}-brand&inStock=true`);
    expect(inStock.body.products).toHaveLength(1);
  });

  it('exposes variantId on the product detail only (D-029)', async () => {
    const product = await prisma.product.findUniqueOrThrow({
      where: { slug: publishedSlug },
      select: { id: true, variants: { select: { id: true }, orderBy: { sortOrder: 'asc' } } },
    });
    const variantId = product.variants[0]!.id;
    await prisma.productImage.createMany({
      data: [
        {
          productId: product.id,
          url: 'https://res.example/v.png',
          publicId: `${PREFIX}/v`,
          variantId,
          sortOrder: 0,
        },
        {
          productId: product.id,
          url: 'https://res.example/s.png',
          publicId: `${PREFIX}/s`,
          sortOrder: 1,
        },
      ],
    });

    const detail = await request(app).get(`/api/v1/products/${publishedSlug}`);
    expect(
      detail.body.product.images.map((i: { variantId: string | null }) => i.variantId),
    ).toEqual([variantId, null]);

    // List and card responses keep their image fields; the card image is still the first by sortOrder.
    const list = await request(app).get(`/api/v1/products?search=${PREFIX}`);
    const item = list.body.products.find((p: { slug: string }) => p.slug === publishedSlug);
    expect(item.images[0].url).toBe('https://res.example/v.png');
    expect(item.images[0]).not.toHaveProperty('variantId');
  });

  it('returns a published product by slug and 404 for unpublished or unknown', async () => {
    const ok = await request(app).get(`/api/v1/products/${publishedSlug}`);
    expect(ok.status).toBe(200);
    expect(ok.body.product.variants).toHaveLength(2);

    const hidden = await request(app).get(`/api/v1/products/${PREFIX}-montre-hidden`);
    expect(hidden.status).toBe(404);

    const bad = await request(app).get('/api/v1/products/Not%20A%20Slug');
    expect(bad.status).toBe(400);
  });
});

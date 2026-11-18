import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';
import { parseAttributeFilters } from './attributes.schemas.js';

const ADMIN = 'attributes-admin@test.local';
const PREFIX = 'attr-test';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let brandSlug: string;
let brandId: string;

/** Test attributes: "attr-test-finish" (single value) and "attr-test-tone" (multi-select). */
let finish: { id: string; values: Record<string, string> };
let tone: { id: string; values: Record<string, string> };

async function cleanup() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.attribute.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.brand.deleteMany({ where: { slug: { startsWith: PREFIX } } });
}

async function createAttribute(name: string, allowMultiple: boolean, labels: string[]) {
  const res = await admin
    .post('/api/v1/admin/attributes')
    .send({ name: `${PREFIX} ${name}`, nameAr: name, allowMultiple });
  expect(res.status).toBe(201);
  let attribute = res.body.attribute;
  for (const [i, label] of labels.entries()) {
    const v = await admin
      .post(`/api/v1/admin/attributes/${attribute.id}/values`)
      .send({ label, labelAr: label, sortOrder: i });
    expect(v.status).toBe(201);
    attribute = v.body.attribute;
  }
  return {
    id: attribute.id as string,
    values: Object.fromEntries(
      attribute.values.map((v: { slug: string; id: string }) => [v.slug, v.id]),
    ),
  };
}

async function createProduct(suffix: string, attributeValueIds: string[]) {
  const res = await admin.post('/api/v1/admin/products').send({
    nameAr: `ساعة ${suffix}`,
    nameFr: `${PREFIX} ${suffix}`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    brandId,
    attributeValueIds,
    variants: [
      { sku: `ATTRTEST-${suffix}`, nameAr: 'أ', nameFr: 'A', price: '1000', stockQuantity: 1 },
    ],
  });
  expect(res.status).toBe(201);
  const published = await admin
    .patch(`/api/v1/admin/products/${res.body.product.id}`)
    .send({ isPublished: true });
  expect(published.status).toBe(200);
  return res.body.product;
}

const slugsOf = (res: request.Response) =>
  res.body.products.map((p: { slug: string }) => p.slug).sort();

beforeAll(async () => {
  await cleanup();
  admin = await adminSession(app, ADMIN);
  const brand = await admin.post('/api/v1/admin/brands').send({ name: `${PREFIX} Brand` });
  brandId = brand.body.brand.id;
  brandSlug = brand.body.brand.slug;
  finish = await createAttribute('Finish', false, ['Brushed', 'Polished']);
  tone = await createAttribute('Tone', true, ['Gold', 'Silver']);

  await createProduct('a', [finish.values.brushed!, tone.values.gold!]);
  await createProduct('b', [finish.values.polished!, tone.values.gold!, tone.values.silver!]);
  await createProduct('c', [finish.values.brushed!, tone.values.silver!]);
});

afterAll(async () => {
  await cleanup();
  await deleteTestUsers(ADMIN);
});

describe('attribute filter parsing', () => {
  it('splits comma lists, lower-cases values and skips reserved or malformed keys', () => {
    expect(
      parseAttributeFilters({
        gender: 'MEN,unisex',
        movement: ['automatic', 'quartz'],
        page: '2',
        brand: 'x',
        'Bad Key': 'a',
        strap: 'not a slug,',
      }),
    ).toEqual({ gender: ['men', 'unisex'], movement: ['automatic', 'quartz'] });
  });
});

describe('admin attributes', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/v1/admin/attributes')).status).toBe(401);
  });

  it('lists the seeded watch attributes with their values', async () => {
    const res = await admin.get('/api/v1/admin/attributes');
    expect(res.status).toBe(200);
    const bySlug = Object.fromEntries(
      res.body.attributes.map((a: { slug: string }) => [a.slug, a]),
    );
    for (const slug of ['gender', 'movement', 'display', 'strap', 'case-size', 'water-resistance'])
      expect(bySlug[slug]).toBeDefined();
    expect(bySlug.gender.allowMultiple).toBe(false);
    expect(bySlug.gender.values.map((v: { slug: string }) => v.slug)).toEqual([
      'men',
      'women',
      'unisex',
      'kids',
    ]);
  });

  it('derives slugs, rejects reserved slugs and duplicate value slugs', async () => {
    const res = await admin.get(`/api/v1/admin/attributes/${finish.id}`);
    expect(res.body.attribute.slug).toBe(`${PREFIX}-finish`);

    const reserved = await admin
      .post('/api/v1/admin/attributes')
      .send({ name: 'Page', nameAr: 'صفحة', slug: 'page' });
    expect(reserved.status).toBe(400);

    const dup = await admin
      .post(`/api/v1/admin/attributes/${finish.id}/values`)
      .send({ label: 'Brushed', labelAr: 'x', slug: 'brushed' });
    expect(dup.status).toBe(409);
  });

  it('updates values and blocks deleting what products use', async () => {
    const renamed = await admin
      .patch(`/api/v1/admin/attributes/${finish.id}/values/${finish.values.polished}`)
      .send({ label: 'Poli miroir' });
    expect(renamed.status).toBe(200);
    expect(
      renamed.body.attribute.values.find((v: { id: string }) => v.id === finish.values.polished)
        .label,
    ).toBe('Poli miroir');

    const usedValue = await admin.delete(
      `/api/v1/admin/attributes/${finish.id}/values/${finish.values.brushed}`,
    );
    expect(usedValue.status).toBe(409);
    expect((await admin.delete(`/api/v1/admin/attributes/${finish.id}`)).status).toBe(409);

    const spare = await admin
      .post(`/api/v1/admin/attributes/${finish.id}/values`)
      .send({ label: 'Sandblasted', labelAr: 'x' });
    const spareId = spare.body.attribute.values.find(
      (v: { slug: string }) => v.slug === 'sandblasted',
    ).id;
    const removed = await admin.delete(`/api/v1/admin/attributes/${finish.id}/values/${spareId}`);
    expect(removed.status).toBe(200);
  });

  it('refuses to make an attribute single-value while a product holds several of its values', async () => {
    const res = await admin
      .patch(`/api/v1/admin/attributes/${tone.id}`)
      .send({ allowMultiple: false });
    expect(res.status).toBe(409);
  });
});

describe('product attribute values', () => {
  it('returns attribute values on products and enforces one value for single-value attributes', async () => {
    const list = await request(app).get(`/api/v1/products?brand=${brandSlug}`);
    const b = list.body.products.find((p: { slug: string }) => p.slug === `${PREFIX}-b`);
    expect(b.attributeValues.map((v: { slug: string }) => v.slug)).toEqual(
      expect.arrayContaining(['polished', 'gold', 'silver']),
    );
    expect(b.attributeValues[0].attribute).toMatchObject({ slug: expect.any(String) });

    const res = await admin.post('/api/v1/admin/products').send({
      nameAr: 'x',
      nameFr: `${PREFIX} invalid`,
      descriptionAr: 'x',
      descriptionFr: 'x',
      attributeValueIds: [finish.values.brushed, finish.values.polished],
      variants: [{ sku: 'ATTRTEST-INVALID', nameAr: 'x', nameFr: 'x', price: '1' }],
    });
    expect(res.status).toBe(400);
  });

  it('keeps the legacy gender column and the Gender attribute in step', async () => {
    const attrs = await admin.get('/api/v1/admin/attributes');
    const gender = attrs.body.attributes.find((a: { slug: string }) => a.slug === 'gender');
    const women = gender.values.find((v: { slug: string }) => v.slug === 'women').id;
    const product = await createProduct('gendered', [women]);
    expect(product.gender).toBe('WOMEN');

    const legacy = await admin
      .patch(`/api/v1/admin/products/${product.id}`)
      .send({ gender: 'MEN' });
    expect(legacy.body.product.attributeValues.map((v: { slug: string }) => v.slug)).toEqual([
      'men',
    ]);
    const filtered = await request(app).get(`/api/v1/products?brand=${brandSlug}&gender=MEN`);
    expect(slugsOf(filtered)).toEqual([`${PREFIX}-gendered`]);
    await prisma.product.delete({ where: { id: product.id } });
  });
});

describe('public filtering and counts', () => {
  const finishKey = `${PREFIX}-finish`;
  const toneKey = `${PREFIX}-tone`;

  it('ORs values within an attribute and ANDs across attributes', async () => {
    const base = `/api/v1/products?brand=${brandSlug}`;
    expect(slugsOf(await request(app).get(`${base}&${toneKey}=gold`))).toEqual([
      `${PREFIX}-a`,
      `${PREFIX}-b`,
    ]);
    expect(slugsOf(await request(app).get(`${base}&${finishKey}=brushed,polished`))).toHaveLength(
      3,
    );
    expect(slugsOf(await request(app).get(`${base}&${finishKey}=brushed&${toneKey}=gold`))).toEqual(
      [`${PREFIX}-a`],
    );
    // Unknown attributes are ignored rather than emptying the catalog.
    expect(slugsOf(await request(app).get(`${base}&utm_source=mail`))).toHaveLength(3);
  });

  it('counts each value with every filter except its own attribute', async () => {
    const res = await request(app).get(
      `/api/v1/attributes?brand=${brandSlug}&${finishKey}=brushed&${toneKey}=gold`,
    );
    expect(res.status).toBe(200);
    const counts = (slug: string) =>
      Object.fromEntries(
        res.body.attributes
          .find((a: { slug: string }) => a.slug === slug)
          .values.map((v: { slug: string; count: number }) => [v.slug, v.count]),
      );
    // Finish counts apply tone=gold only: a (brushed), b (polished).
    expect(counts(finishKey)).toEqual({ brushed: 1, polished: 1 });
    // Tone counts apply finish=brushed only: a (gold), c (silver).
    expect(counts(toneKey)).toEqual({ gold: 1, silver: 1 });
  });
});

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';

const mocks = vi.hoisted(() => ({
  configured: true,
  upload: vi.fn(),
  del: vi.fn(),
}));

vi.mock('../../lib/cloudinary.js', () => ({
  isConfigured: () => mocks.configured,
  uploadImage: mocks.upload,
  deleteImage: mocks.del,
}));

// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const ADMIN = 'images-admin@test.local';
const PREFIX = 'img-test';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let productId: string;
let counter = 0;

beforeAll(async () => {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  admin = await adminSession(app, ADMIN);
  const created = await admin.post('/api/v1/admin/products').send({
    nameAr: 'ساعة',
    nameFr: `${PREFIX} Montre`,
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    variants: [{ sku: 'IMGTEST-A', nameAr: 'a', nameFr: 'a', price: 1000 }],
  });
  productId = created.body.product.id;
  mocks.upload.mockImplementation(async () => {
    counter += 1;
    return {
      url: `https://res.example/${counter}.png`,
      publicId: `${PREFIX}/${counter}`,
      width: 1,
      height: 1,
    };
  });
  mocks.del.mockResolvedValue(undefined);
});

afterAll(async () => {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await deleteTestUsers(ADMIN);
});

const url = () => `/api/v1/admin/products/${productId}/images`;

describe('product images', () => {
  it('uploads a validated image and appends it in order', async () => {
    const first = await admin
      .post(url())
      .field('altFr', 'Vue de face')
      .attach('image', PNG, 'front.png');
    expect(first.status).toBe(201);
    expect(first.body.product.images).toEqual([
      expect.objectContaining({
        url: 'https://res.example/1.png',
        altFr: 'Vue de face',
        sortOrder: 0,
      }),
    ]);
    expect(mocks.upload).toHaveBeenCalledWith(expect.any(Buffer), productId);

    const second = await admin.post(url()).attach('image', PNG, 'side.png');
    expect(second.body.product.images.map((i: { sortOrder: number }) => i.sortOrder)).toEqual([
      0, 1,
    ]);
  });

  it('rejects files that are not images by content or declared type, and oversized files', async () => {
    const fake = await admin.post(url()).attach('image', Buffer.from('definitely not an image'), {
      filename: 'x.png',
      contentType: 'image/png',
    });
    expect(fake.status).toBe(400);
    expect(fake.body.error.message).toMatch(/not a supported image/);

    const text = await admin
      .post(url())
      .attach('image', PNG, { filename: 'x.txt', contentType: 'text/plain' });
    expect(text.status).toBe(400);

    const big = await admin.post(url()).attach('image', Buffer.alloc(5 * 1024 * 1024 + 1, 0), {
      filename: 'big.png',
      contentType: 'image/png',
    });
    expect(big.status).toBe(400);
    expect(big.body.error.code).toBe('UPLOAD_ERROR');

    const missing = await admin.post(url()).field('altFr', 'no file');
    expect(missing.status).toBe(400);
  });

  it('updates alt text, reorders, and deletes (removing from Cloudinary)', async () => {
    const current = await admin.get(`/api/v1/admin/products/${productId}`);
    const [a, b] = current.body.product.images as { id: string }[];

    const updated = await admin.patch(`${url()}/${a!.id}`).send({ altAr: 'الواجهة' });
    expect(updated.body.product.images[0].altAr).toBe('الواجهة');

    const reordered = await admin.post(`${url()}/reorder`).send({ imageIds: [b!.id, a!.id] });
    expect(reordered.status).toBe(200);
    expect(reordered.body.product.images.map((i: { id: string }) => i.id)).toEqual([b!.id, a!.id]);

    const incomplete = await admin.post(`${url()}/reorder`).send({ imageIds: [a!.id] });
    expect(incomplete.status).toBe(400);

    const removed = await admin.delete(`${url()}/${b!.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.product.images).toHaveLength(1);
    expect(mocks.del).toHaveBeenCalledWith(`${PREFIX}/2`);
  });

  it('links an image to a variant of the same product, clears it, and refuses other variants (D-029)', async () => {
    const product = (await admin.get(`/api/v1/admin/products/${productId}`)).body.product;
    const variantId = product.variants[0].id as string;
    const other = await admin.post('/api/v1/admin/products').send({
      nameAr: 'ساعة',
      nameFr: `${PREFIX} Autre`,
      descriptionAr: 'وصف',
      descriptionFr: 'Description',
      variants: [{ sku: 'IMGTEST-B', nameAr: 'b', nameFr: 'b', price: 1000 }],
    });
    const foreignVariantId = other.body.product.variants[0].id as string;

    // Upload straight onto a variant (multipart field), then clear and re-link through PATCH.
    const uploaded = await admin
      .post(url())
      .field('variantId', variantId)
      .attach('image', PNG, 'strap.png');
    expect(uploaded.status).toBe(201);
    const image = uploaded.body.product.images.at(-1);
    expect(image.variantId).toBe(variantId);

    const cleared = await admin.patch(`${url()}/${image.id}`).send({ variantId: null });
    expect(cleared.status).toBe(200);
    expect(
      cleared.body.product.images.find((i: { id: string }) => i.id === image.id).variantId,
    ).toBeNull();

    const linked = await admin.patch(`${url()}/${image.id}`).send({ variantId });
    expect(
      linked.body.product.images.find((i: { id: string }) => i.id === image.id).variantId,
    ).toBe(variantId);

    // A variant of another product, an unknown id, or a malformed id are all refused.
    const foreign = await admin.patch(`${url()}/${image.id}`).send({ variantId: foreignVariantId });
    expect(foreign.status).toBe(400);
    const foreignUpload = await admin
      .post(url())
      .field('variantId', foreignVariantId)
      .attach('image', PNG, 'other.png');
    expect(foreignUpload.status).toBe(400);
    const malformed = await admin.patch(`${url()}/${image.id}`).send({ variantId: 'nope' });
    expect(malformed.status).toBe(400);

    // An empty multipart field uploads a shared image.
    const shared = await admin.post(url()).field('variantId', '').attach('image', PNG, 'box.png');
    expect(shared.status).toBe(201);
    expect(shared.body.product.images.at(-1).variantId).toBeNull();
  });

  it('keeps the images of a deleted variant as shared images (D-029)', async () => {
    const added = await admin.post(`/api/v1/admin/products/${productId}/variants`).send({
      sku: 'IMGTEST-C',
      nameAr: 'c',
      nameFr: 'c',
      price: 1200,
    });
    expect(added.status).toBe(201);
    const variant = added.body.product.variants.find((v: { sku: string }) => v.sku === 'IMGTEST-C');
    const image = (
      await admin.post(url()).field('variantId', variant.id).attach('image', PNG, 'c.png')
    ).body.product.images.at(-1);
    expect(image.variantId).toBe(variant.id);

    const removed = await admin.delete(
      `/api/v1/admin/products/${productId}/variants/${variant.id}`,
    );
    expect(removed.status).toBe(200);
    const kept = removed.body.product.images.find((i: { id: string }) => i.id === image.id);
    expect(kept).toBeDefined();
    expect(kept.variantId).toBeNull();
  });

  it('returns 503 when Cloudinary is not configured', async () => {
    mocks.configured = false;
    const res = await admin.post(url()).attach('image', PNG, 'front.png');
    expect(res.status).toBe(503);
    mocks.configured = true;
  });
});

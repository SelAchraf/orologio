import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

const ADMIN = 'brand-image-admin@test.local';
const PREFIX = 'brandimg-test';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let counter = 0;

async function createBrand(suffix: string) {
  const res = await admin
    .post('/api/v1/admin/brands')
    .send({ name: `${PREFIX} ${suffix}`, slug: `${PREFIX}-${suffix}` });
  return res.body.brand.id as string;
}

const imageUrl = (id: string) => `/api/v1/admin/brands/${id}/image`;

beforeAll(async () => {
  await prisma.brand.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  admin = await adminSession(app, ADMIN);
});

beforeEach(() => {
  mocks.configured = true;
  mocks.upload.mockReset().mockImplementation(async () => {
    counter += 1;
    return {
      url: `https://res.example/brands/${counter}.png`,
      publicId: `${PREFIX}/${counter}`,
      width: 1,
      height: 1,
    };
  });
  mocks.del.mockReset().mockResolvedValue(undefined);
});

afterAll(async () => {
  await prisma.brand.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await deleteTestUsers(ADMIN);
});

describe('brand images', () => {
  it('uploads, exposes, replaces (deleting the old file) and removes a logo', async () => {
    const id = await createBrand('cycle');

    const first = await admin.put(imageUrl(id)).attach('image', PNG, 'logo.png');
    expect(first.status).toBe(200);
    expect(first.body.brand.imageUrl).toMatch(/^https:\/\/res\.example\/brands\//);
    expect(first.body.brand).not.toHaveProperty('imagePublicId');
    const firstPublicId = mocks.upload.mock.results[0]!.value as Promise<{ publicId: string }>;

    const publicList = await admin.get('/api/v1/brands');
    const listed = publicList.body.brands.find((b: { id: string }) => b.id === id);
    expect(listed).toEqual({
      id,
      slug: `${PREFIX}-cycle`,
      name: `${PREFIX} cycle`,
      imageUrl: first.body.brand.imageUrl,
    });

    const second = await admin.put(imageUrl(id)).attach('image', PNG, 'logo2.png');
    expect(second.status).toBe(200);
    expect(second.body.brand.imageUrl).not.toBe(first.body.brand.imageUrl);
    expect(mocks.del).toHaveBeenCalledWith((await firstPublicId).publicId);

    const removed = await admin.delete(imageUrl(id));
    expect(removed.status).toBe(200);
    expect(removed.body.brand.imageUrl).toBeNull();
    expect(mocks.del).toHaveBeenCalledTimes(2);

    const again = await admin.delete(imageUrl(id));
    expect(again.status).toBe(200);
    expect(mocks.del).toHaveBeenCalledTimes(2);
  });

  it('keeps brands without a logo working, with imageUrl null', async () => {
    const id = await createBrand('plain');
    const list = await admin.get('/api/v1/admin/brands');
    const row = list.body.brands.find((b: { id: string }) => b.id === id);
    expect(row.imageUrl).toBeNull();
    expect(row._count).toEqual({ products: 0 });

    const renamed = await admin.patch(`/api/v1/admin/brands/${id}`).send({ isActive: false });
    expect(renamed.status).toBe(200);
    expect(renamed.body.brand.imageUrl).toBeNull();
  });

  it('deletes the logo file when the brand is deleted', async () => {
    const id = await createBrand('deleted');
    await admin.put(imageUrl(id)).attach('image', PNG, 'logo.png');
    const publicId = (await mocks.upload.mock.results[0]!.value).publicId as string;

    const res = await admin.delete(`/api/v1/admin/brands/${id}`);
    expect(res.status).toBe(204);
    expect(mocks.del).toHaveBeenCalledWith(publicId);
  });

  it('still succeeds when the old file cannot be deleted from storage', async () => {
    const id = await createBrand('flaky');
    await admin.put(imageUrl(id)).attach('image', PNG, 'logo.png');
    mocks.del.mockRejectedValueOnce(new Error('storage down'));

    const res = await admin.put(imageUrl(id)).attach('image', PNG, 'logo2.png');
    expect(res.status).toBe(200);
    expect(res.body.brand.imageUrl).toBeTruthy();
  });

  it('rejects non-images, SVG, missing files and unknown brands', async () => {
    const id = await createBrand('invalid');

    const fake = await admin.put(imageUrl(id)).attach('image', Buffer.from('not an image'), {
      filename: 'x.png',
      contentType: 'image/png',
    });
    expect(fake.status).toBe(400);

    const svg = await admin
      .put(imageUrl(id))
      .attach('image', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), {
        filename: 'x.svg',
        contentType: 'image/svg+xml',
      });
    expect(svg.status).toBe(400);

    const missing = await admin.put(imageUrl(id)).field('note', 'no file');
    expect(missing.status).toBe(400);

    const unknown = await admin.put(imageUrl('nope')).attach('image', PNG, 'logo.png');
    expect(unknown.status).toBe(404);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('requires an admin session and returns 503 when uploads are not configured', async () => {
    const id = await createBrand('guarded');
    const { default: request } = await import('supertest');
    const anonymous = await request(app).put(imageUrl(id)).attach('image', PNG, 'logo.png');
    expect(anonymous.status).toBe(401);

    mocks.configured = false;
    const res = await admin.put(imageUrl(id)).attach('image', PNG, 'logo.png');
    expect(res.status).toBe(503);
  });
});

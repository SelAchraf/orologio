import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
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

const ADMIN = 'category-image-admin@test.local';
const PREFIX = 'catimg-test';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
let counter = 0;

async function createCategory(suffix: string) {
  const res = await admin
    .post('/api/v1/admin/categories')
    .send({ nameFr: `${PREFIX} ${suffix}`, nameAr: 'فئة', slug: `${PREFIX}-${suffix}` });
  return res.body.category.id as string;
}

const imageUrl = (id: string) => `/api/v1/admin/categories/${id}/image`;

beforeAll(async () => {
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  admin = await adminSession(app, ADMIN);
});

beforeEach(() => {
  mocks.configured = true;
  mocks.upload.mockReset().mockImplementation(async () => {
    counter += 1;
    return {
      url: `https://res.example/categories/${counter}.jpg`,
      publicId: `${PREFIX}/${counter}`,
      width: 1,
      height: 1,
    };
  });
  mocks.del.mockReset().mockResolvedValue(undefined);
});

afterAll(async () => {
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await deleteTestUsers(ADMIN);
});

describe('category images', () => {
  it('uploads, exposes publicly, replaces (deleting the old file) and removes an image', async () => {
    const id = await createCategory('cycle');

    const first = await admin.put(imageUrl(id)).attach('image', PNG, 'photo.png');
    expect(first.status).toBe(200);
    expect(first.body.category.imageUrl).toMatch(/^https:\/\/res\.example\/categories\//);
    expect(first.body.category).not.toHaveProperty('imagePublicId');
    expect(mocks.upload).toHaveBeenCalledWith(expect.any(Buffer), 'categories');
    const firstPublicId = (await mocks.upload.mock.results[0]!.value).publicId as string;

    const list = await request(app).get('/api/v1/categories');
    const listed = list.body.categories.find((c: { id: string }) => c.id === id);
    expect(listed.imageUrl).toBe(first.body.category.imageUrl);

    const second = await admin.put(imageUrl(id)).attach('image', PNG, 'photo2.png');
    expect(second.status).toBe(200);
    expect(mocks.del).toHaveBeenCalledWith(firstPublicId);

    const removed = await admin.delete(imageUrl(id));
    expect(removed.status).toBe(200);
    expect(removed.body.category.imageUrl).toBeNull();
    expect(mocks.del).toHaveBeenCalledTimes(2);
  });

  it('deletes the file when the category is deleted', async () => {
    const id = await createCategory('deleted');
    await admin.put(imageUrl(id)).attach('image', PNG, 'photo.png');
    const publicId = (await mocks.upload.mock.results[0]!.value).publicId as string;

    const res = await admin.delete(`/api/v1/admin/categories/${id}`);
    expect(res.status).toBe(204);
    expect(mocks.del).toHaveBeenCalledWith(publicId);
  });

  it('rejects non-images, missing files, unknown categories, anonymous users; 503 when not configured', async () => {
    const id = await createCategory('invalid');

    const fake = await admin.put(imageUrl(id)).attach('image', Buffer.from('not an image'), {
      filename: 'x.png',
      contentType: 'image/png',
    });
    expect(fake.status).toBe(400);
    expect((await admin.put(imageUrl(id))).status).toBe(400);
    expect((await admin.put(imageUrl('missing')).attach('image', PNG, 'p.png')).status).toBe(404);
    expect((await request(app).put(imageUrl(id)).attach('image', PNG, 'p.png')).status).toBe(401);

    mocks.configured = false;
    expect((await admin.put(imageUrl(id)).attach('image', PNG, 'p.png')).status).toBe(503);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});

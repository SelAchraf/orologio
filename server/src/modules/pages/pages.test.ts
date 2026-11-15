import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';

const app = createApp();

beforeAll(async () => {
  await prisma.page.upsert({
    where: { key: 'FAQ' },
    create: {
      key: 'FAQ',
      titleAr: 'أسئلة',
      titleFr: 'FAQ',
      contentAr: 'محتوى',
      contentFr: 'Contenu',
      isPublished: false,
    },
    update: { isPublished: false },
  });
});

afterAll(async () => {
  await prisma.page.deleteMany({ where: { key: 'FAQ' } });
});

describe('public pages', () => {
  it('hides unpublished pages, serves published ones, rejects unknown keys', async () => {
    expect((await request(app).get('/api/v1/pages/FAQ')).status).toBe(404);
    await prisma.page.update({ where: { key: 'FAQ' }, data: { isPublished: true } });
    const ok = await request(app).get('/api/v1/pages/FAQ');
    expect(ok.status).toBe(200);
    expect(ok.body.page).toMatchObject({ key: 'FAQ', titleFr: 'FAQ', contentAr: 'محتوى' });
    expect((await request(app).get('/api/v1/pages/NOPE')).status).toBe(400);
  });
});

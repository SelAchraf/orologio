import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';

const PREFIX = 'seo-test';
const app = createApp();
const origin = env.CLIENT_ORIGIN.replace(/\/$/, '');

async function cleanup() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
}

const product = (slug: string, isPublished: boolean) => ({
  slug: `${PREFIX}-${slug}`,
  nameAr: 'ساعة',
  nameFr: 'Montre',
  descriptionAr: 'وصف',
  descriptionFr: 'Description',
  isPublished,
});

beforeAll(async () => {
  await cleanup();
  await prisma.product.createMany({
    data: [product('live', true), product('draft', false), product('a&b', true)],
  });
  await prisma.category.createMany({
    data: [
      { slug: `${PREFIX}-active`, nameAr: 'فئة', nameFr: 'Catégorie' },
      { slug: `${PREFIX}-hidden`, nameAr: 'فئة', nameFr: 'Catégorie', isActive: false },
    ],
  });
});

afterAll(cleanup);

describe('robots.txt', () => {
  it('disallows private screens and points to the sitemap', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/plain/);
    for (const path of [
      '/api/',
      '/fr/admin',
      '/ar/admin',
      '/fr/checkout',
      '/ar/cart',
      '/fr/order',
    ]) {
      expect(res.text).toContain(`Disallow: ${path}`);
    }
    expect(res.text).toContain(`Sitemap: ${origin}/sitemap.xml`);
  });
});

describe('sitemap.xml', () => {
  it('lists published products and active categories in both languages with alternates', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/xml/);
    const xml = res.text;

    for (const locale of ['fr', 'ar']) {
      expect(xml).toContain(`<loc>${origin}/${locale}</loc>`);
      expect(xml).toContain(`<loc>${origin}/${locale}/shop</loc>`);
      expect(xml).toContain(`<loc>${origin}/${locale}/product/${PREFIX}-live</loc>`);
      expect(xml).toContain(`<loc>${origin}/${locale}/shop/${PREFIX}-active</loc>`);
    }
    expect(xml).toContain(
      `<xhtml:link rel="alternate" hreflang="x-default" href="${origin}/fr/product/${PREFIX}-live"/>`,
    );
    expect(xml).toContain(
      `<xhtml:link rel="alternate" hreflang="ar" href="${origin}/ar/product/${PREFIX}-live"/>`,
    );
    // Unpublished products and inactive categories stay out; special characters are escaped.
    expect(xml).not.toContain(`${PREFIX}-draft`);
    expect(xml).not.toContain(`${PREFIX}-hidden`);
    expect(xml).toContain(`/product/${PREFIX}-a&amp;b</loc>`);
    expect(xml).not.toContain('/admin');
  });
});

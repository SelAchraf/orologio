import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';

/** Storefront locales (D-022); French is the default and the `x-default` alternate. */
const LOCALES = ['fr', 'ar'] as const;
const DEFAULT_LOCALE = 'fr';

/** Paths that must not be indexed: admin, cart, checkout and order confirmation (D-046). */
const PRIVATE_PATHS = ['admin', 'cart', 'checkout', 'order'];

interface SitemapEntry {
  /** Path after the locale prefix, e.g. `/shop` or `/product/slug`; empty for the home page. */
  path: string;
  lastmod?: Date;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const siteUrl = (locale: string, path: string) =>
  `${env.CLIENT_ORIGIN.replace(/\/$/, '')}/${locale}${path}`;

/** robots.txt for the storefront origin: private screens disallowed, sitemap advertised. */
export function buildRobots(): string {
  const disallow = LOCALES.flatMap((l) => PRIVATE_PATHS.map((p) => `Disallow: /${l}/${p}`));
  return [
    'User-agent: *',
    'Disallow: /api/',
    ...disallow,
    '',
    `Sitemap: ${env.CLIENT_ORIGIN.replace(/\/$/, '')}/sitemap.xml`,
    '',
  ].join('\n');
}

/** The indexable storefront: home, shop, active categories, published products and pages. */
async function sitemapEntries(): Promise<SitemapEntry[]> {
  const [categories, products, pages] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
      orderBy: { slug: 'asc' },
    }),
    prisma.product.findMany({
      where: { isPublished: true },
      select: { slug: true, updatedAt: true },
      orderBy: { slug: 'asc' },
    }),
    prisma.page.findMany({
      where: { isPublished: true },
      select: { key: true, updatedAt: true },
      orderBy: { key: 'asc' },
    }),
  ]);
  return [
    { path: '' },
    { path: '/shop' },
    ...categories.map((c) => ({ path: `/shop/${c.slug}`, lastmod: c.updatedAt })),
    ...products.map((p) => ({ path: `/product/${p.slug}`, lastmod: p.updatedAt })),
    ...pages.map((p) => ({ path: `/pages/${p.key}`, lastmod: p.updatedAt })),
  ];
}

/**
 * sitemap.xml: one `<url>` per page and language, each listing both languages and `x-default`
 * as alternates, so search engines pair the French and Arabic versions.
 */
export async function buildSitemap(): Promise<string> {
  const entries = await sitemapEntries();
  const urls = entries.flatMap(({ path, lastmod }) => {
    const alternates = [
      ...LOCALES.map(
        (l) =>
          `    <xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(siteUrl(l, path))}"/>`,
      ),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(siteUrl(DEFAULT_LOCALE, path))}"/>`,
    ];
    return LOCALES.map((locale) =>
      [
        '  <url>',
        `    <loc>${escapeXml(siteUrl(locale, path))}</loc>`,
        ...(lastmod ? [`    <lastmod>${lastmod.toISOString()}</lastmod>`] : []),
        ...alternates,
        '  </url>',
      ].join('\n'),
    );
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

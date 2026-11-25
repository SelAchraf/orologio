import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n';

/**
 * Search metadata rules (D-046). Pure helpers, so they can be tested without a document.
 */

/** Screens that are never indexed: admin, cart, checkout, order confirmation. */
const PRIVATE = /^\/(?:fr|ar)\/(?:admin|cart|checkout|order)(?:\/|$)/;

/** Query parameters that keep a page indexable: the page number and a single gender. */
const INDEXABLE_PARAMS = ['page', 'gender'];

export interface PageSeo {
  /** Absolute canonical URL: the path plus only `page` (> 1) and a single `gender`. */
  canonical: string;
  /** Absolute URL of this page in each language, plus `x-default` (French). */
  alternates: { hreflang: Locale | 'x-default'; href: string }[];
  /** True for private screens and for filtered, sorted or searched listings. */
  noindex: boolean;
}

function indexableSearch(search: string): { kept: URLSearchParams; extra: boolean } {
  const params = new URLSearchParams(search);
  const kept = new URLSearchParams();
  let extra = false;
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    if (!INDEXABLE_PARAMS.includes(key) || values.length > 1) {
      extra = true;
      continue;
    }
    const value = values[0]!;
    if (key === 'page' && (!/^\d+$/.test(value) || Number(value) <= 1)) continue;
    kept.set(key, value);
  }
  kept.sort();
  return { kept, extra };
}

/** Replaces the locale segment of a storefront path. */
export function localizedPath(pathname: string, locale: Locale): string {
  return pathname.replace(/^\/(?:fr|ar)(?=\/|$)/, `/${locale}`);
}

export function pageSeo(origin: string, pathname: string, search: string): PageSeo {
  const { kept, extra } = indexableSearch(search);
  const query = kept.toString();
  const url = (path: string) => `${origin}${path}${query ? `?${query}` : ''}`;
  return {
    canonical: url(pathname),
    alternates: [
      ...LOCALES.map((l) => ({ hreflang: l, href: url(localizedPath(pathname, l)) })),
      { hreflang: 'x-default' as const, href: url(localizedPath(pathname, DEFAULT_LOCALE)) },
    ],
    noindex: PRIVATE.test(pathname) || extra,
  };
}

/** Open Graph locale for each storefront language. */
export const OG_LOCALE: Record<Locale, string> = { fr: 'fr_DZ', ar: 'ar_DZ' };

/** JSON for a `<script type="application/ld+json">`: escaped so it cannot close the tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

interface ProductLike {
  nameAr: string;
  nameFr: string;
  descriptionAr: string;
  descriptionFr: string;
  brand: { name: string } | null;
  images: { url: string }[];
  variants: { sku: string; price: string; stockQuantity: number; isActive: boolean }[];
}

/**
 * schema.org Product for the product page: name, description, brand, images and an offer in DZD
 * (an AggregateOffer when active variants have different prices).
 */
export function productStructuredData(product: ProductLike, locale: Locale, url: string) {
  const variants = product.variants.filter((v) => v.isActive);
  const prices = variants.map((v) => Number(v.price)).filter((p) => Number.isFinite(p));
  const availability = variants.some((v) => v.stockQuantity > 0)
    ? 'https://schema.org/InStock'
    : 'https://schema.org/OutOfStock';
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const offers =
    prices.length === 0
      ? undefined
      : low === high
        ? { '@type': 'Offer', url, priceCurrency: 'DZD', price: String(low), availability }
        : {
            '@type': 'AggregateOffer',
            url,
            priceCurrency: 'DZD',
            lowPrice: String(low),
            highPrice: String(high),
            offerCount: variants.length,
            availability,
          };
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: locale === 'ar' ? product.nameAr : product.nameFr,
    description: locale === 'ar' ? product.descriptionAr : product.descriptionFr,
    ...(product.images.length ? { image: product.images.map((i) => i.url) } : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand.name } } : {}),
    ...(variants.length === 1 ? { sku: variants[0]!.sku } : {}),
    ...(offers ? { offers } : {}),
  };
}

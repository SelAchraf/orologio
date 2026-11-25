import { describe, expect, it } from 'vitest';
import { jsonLd, localizedPath, pageSeo, productStructuredData } from './seo';

const ORIGIN = 'https://orologio.dz';

describe('pageSeo', () => {
  it('builds the canonical URL and both language alternates', () => {
    const seo = pageSeo(ORIGIN, '/fr/product/montre-a', '');
    expect(seo.noindex).toBe(false);
    expect(seo.canonical).toBe(`${ORIGIN}/fr/product/montre-a`);
    expect(seo.alternates).toEqual([
      { hreflang: 'fr', href: `${ORIGIN}/fr/product/montre-a` },
      { hreflang: 'ar', href: `${ORIGIN}/ar/product/montre-a` },
      { hreflang: 'x-default', href: `${ORIGIN}/fr/product/montre-a` },
    ]);
  });

  it('keeps only a page number above 1 and a single gender', () => {
    expect(pageSeo(ORIGIN, '/ar/shop', '?page=3&gender=men').canonical).toBe(
      `${ORIGIN}/ar/shop?gender=men&page=3`,
    );
    expect(pageSeo(ORIGIN, '/fr/shop', '?page=1').canonical).toBe(`${ORIGIN}/fr/shop`);
    expect(pageSeo(ORIGIN, '/fr/shop', '?page=2').noindex).toBe(false);
  });

  it('does not index filtered, sorted or searched listings', () => {
    for (const search of [
      '?q=rolex',
      '?sort=price-asc',
      '?brand=x&page=2',
      '?gender=men&gender=women',
    ]) {
      const seo = pageSeo(ORIGIN, '/fr/shop', search);
      expect(seo.noindex).toBe(true);
      expect(seo.canonical).not.toContain('q=');
    }
  });

  it('does not index private screens', () => {
    for (const path of [
      '/fr/admin',
      '/ar/admin/orders',
      '/fr/cart',
      '/ar/checkout',
      '/fr/order/ORO-ABCD2345',
    ]) {
      expect(pageSeo(ORIGIN, path, '').noindex).toBe(true);
    }
    expect(pageSeo(ORIGIN, '/fr/pages/ABOUT', '').noindex).toBe(false);
  });
});

describe('localizedPath', () => {
  it('swaps only the leading locale segment', () => {
    expect(localizedPath('/fr', 'ar')).toBe('/ar');
    expect(localizedPath('/fr/shop/fr-collection', 'ar')).toBe('/ar/shop/fr-collection');
  });
});

describe('productStructuredData', () => {
  const product = {
    nameAr: 'ساعة',
    nameFr: 'Montre',
    descriptionAr: 'وصف',
    descriptionFr: 'Description',
    brand: { name: 'Marque' },
    images: [{ url: 'https://res.cloudinary.com/x/a.jpg' }],
    variants: [
      { sku: 'A', price: '45000', stockQuantity: 0, isActive: true },
      { sku: 'B', price: '39999.5', stockQuantity: 2, isActive: true },
      { sku: 'C', price: '1', stockQuantity: 9, isActive: false },
    ],
  };

  it('describes a product with an aggregate offer over active variants', () => {
    const data = productStructuredData(product, 'fr', `${ORIGIN}/fr/product/m`);
    expect(data).toMatchObject({
      '@type': 'Product',
      name: 'Montre',
      brand: { '@type': 'Brand', name: 'Marque' },
      image: ['https://res.cloudinary.com/x/a.jpg'],
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'DZD',
        lowPrice: '39999.5',
        highPrice: '45000',
        offerCount: 2,
        availability: 'https://schema.org/InStock',
      },
    });
    expect(data).not.toHaveProperty('sku');
  });

  it('uses a single offer and the sku for one variant, in the page language', () => {
    const one = { ...product, variants: [product.variants[0]!] };
    const data = productStructuredData(one, 'ar', `${ORIGIN}/ar/product/m`);
    expect(data).toMatchObject({
      name: 'ساعة',
      sku: 'A',
      offers: { '@type': 'Offer', price: '45000', availability: 'https://schema.org/OutOfStock' },
    });
  });
});

describe('jsonLd', () => {
  it('escapes "<" so the script cannot be closed by content', () => {
    expect(jsonLd({ a: '</script><script>x' })).not.toContain('<');
  });
});

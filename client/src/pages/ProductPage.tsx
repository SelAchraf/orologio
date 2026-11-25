import { useState } from 'react';
import { Link, useLoaderData } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { jsonLd, productStructuredData } from '@/lib/seo';
import { cdnImage } from '@/lib/image';
import type { Product } from '@/types/catalog';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/States';
import { ProductGallery } from '@/components/product/ProductGallery';
import { imagesForVariant } from '@/features/catalog/variant-images';
import { ProductGrid } from '@/components/product/ProductGrid';
import { PriceTag } from '@/components/product/PriceTag';
import { StockBadge } from '@/components/product/StockBadge';
import { VariantSelector } from '@/components/product/VariantSelector';
import { ProductActions } from '@/components/product/ProductActions';

export interface ProductData {
  product: Product;
  related: Product[];
}

export function ProductPage() {
  const { product, related } = useLoaderData() as ProductData;
  const { locale } = useLocale();
  const t = useT();
  const name = pick(product, 'name', locale);
  const description = pick(product, 'description', locale);
  usePageMeta(name, description.slice(0, 160), {
    type: 'product',
    image: product.images[0] && cdnImage(product.images[0].url, 1200),
  });
  const structuredData = jsonLd(
    productStructuredData(
      product,
      locale,
      `${window.location.origin}${paths.product(locale, product.slug)}`,
    ),
  );

  const initial = product.variants.find((v) => v.isDefault) ?? product.variants[0];
  const [variantId, setVariantId] = useState(initial?.id ?? '');
  const variant = product.variants.find((v) => v.id === variantId) ?? initial;

  return (
    <Container className="pt-page">
      {/* Escaped JSON only (no "<"), so the content cannot close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <Link
        to={paths.shop(locale)}
        className="group inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors hover:text-forest"
      >
        <ArrowLeft
          className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5 motion-reduce:transform-none rtl:-scale-x-100 rtl:group-hover:translate-x-0.5"
          aria-hidden="true"
        />
        {t('product', 'backToShop')}
      </Link>

      <div className="mt-4 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16 xl:gap-20">
        <div className="lg:col-span-7">
          {/* Keyed by variant so a change of version starts again on its first image. */}
          <ProductGallery
            key={`${product.id}-${variant?.id ?? ''}`}
            images={imagesForVariant(product.images, variant?.id)}
            productName={name}
          />
        </div>

        {/* The buying column stays in view while a tall gallery scrolls past it on desktop. */}
        <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
          {product.brand && (
            <p className="text-[11px] tracking-[0.18em] text-muted uppercase">
              {product.brand.name}
            </p>
          )}
          <h1 className="mt-3 font-display text-display-2 text-forest">{name}</h1>

          {variant && (
            <div className="mt-8 space-y-4 border-y border-line py-7">
              <PriceTag amount={variant.price} className="text-[1.75rem] leading-none" />
              <StockBadge quantity={variant.stockQuantity} />
              <VariantSelector
                variants={product.variants}
                selectedId={variant.id}
                onSelect={setVariantId}
              />
              <p className="text-xs text-muted">
                {t('product', 'reference')}: <span dir="ltr">{variant.sku}</span>
              </p>
            </div>
          )}

          {variant && (
            <div className="mt-7">
              <ProductActions key={variant.id} product={product} variant={variant} />
            </div>
          )}

          <section className="mt-10 border-t border-line pt-8">
            <h2 className="text-sm font-semibold text-forest">{t('product', 'description')}</h2>
            <div className="mt-3 max-w-[65ch] leading-relaxed whitespace-pre-line text-charcoal">
              {description}
            </div>
          </section>

          {product.categories.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-2">
              {product.categories.map((c) => (
                <li key={c.id}>
                  <Link
                    to={paths.category(locale, c.slug)}
                    className="inline-flex min-h-11 items-center border border-line bg-white px-4 text-sm transition-colors hover:border-forest"
                  >
                    {pick(c, 'name', locale)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-section">
          <SectionHeading title={t('product', 'related')} />
          <ProductGrid products={related} />
        </section>
      )}
    </Container>
  );
}

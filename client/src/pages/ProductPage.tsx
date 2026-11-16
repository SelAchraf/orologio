import { useState } from 'react';
import { Link, useLoaderData } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Product } from '@/types/catalog';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/States';
import { ProductGallery } from '@/components/product/ProductGallery';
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
  usePageMeta(name, description.slice(0, 160));

  const initial = product.variants.find((v) => v.isDefault) ?? product.variants[0];
  const [variantId, setVariantId] = useState(initial?.id ?? '');
  const variant = product.variants.find((v) => v.id === variantId) ?? initial;

  return (
    <Container className="py-10 sm:py-14">
      <Link
        to={paths.shop(locale)}
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-forest"
      >
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        {t('product', 'backToShop')}
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <ProductGallery key={product.id} images={product.images} productName={name} />
        </div>

        <div className="lg:col-span-5">
          {product.brand && (
            <p className="text-xs tracking-widest text-muted uppercase">{product.brand.name}</p>
          )}
          <h1 className="mt-2 font-display text-4xl leading-tight text-forest sm:text-5xl">
            {name}
          </h1>

          {variant && (
            <div className="mt-6 space-y-4 border-y border-line py-6">
              <PriceTag amount={variant.price} className="text-2xl" />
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
            <div className="mt-6">
              <ProductActions key={variant.id} product={product} variant={variant} />
            </div>
          )}

          <section className="mt-8">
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
        <section className="mt-24">
          <SectionHeading title={t('product', 'related')} />
          <ProductGrid products={related} />
        </section>
      )}
    </Container>
  );
}

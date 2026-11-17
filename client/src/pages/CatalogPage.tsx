import { useState } from 'react';
import { useLoaderData, useRouteLoaderData } from 'react-router';
import { SlidersHorizontal } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Brand, Category, PageMeta, Product } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { EmptyState } from '@/components/ui/States';
import { SiteImage } from '@/components/ui/SiteImage';
import { ImageReveal } from '@/components/motion/Reveal';
import { ProductGrid } from '@/components/product/ProductGrid';
import { CatalogFilters } from '@/features/catalog/CatalogFilters';
import { CatalogToolbar } from '@/features/catalog/CatalogToolbar';
import { Pagination } from '@/features/catalog/Pagination';

export interface CatalogData {
  products: Product[];
  meta: PageMeta;
  brands: Brand[];
  category: Category | null;
}

export function CatalogPage() {
  const { products, meta, brands, category } = useLoaderData() as CatalogData;
  const { categories } = useRouteLoaderData('layout') as LayoutData;
  const { locale } = useLocale();
  const t = useT();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const title = category ? pick(category, 'name', locale) : t('catalog', 'allProducts');
  const description = category ? pick(category, 'description', locale) : null;
  usePageMeta(title, description ?? t('meta', 'tagline'));

  return (
    <Container className="pt-page">
      <header className="mb-10">
        <div className="md:grid md:grid-cols-12 md:items-end md:gap-10">
          <div className={category ? 'md:col-span-5' : 'md:col-span-12'}>
            <h1 className="font-display text-display-2 text-forest">{title}</h1>
            {description && <p className="mt-3 max-w-2xl text-muted">{description}</p>}
          </div>
          {/* Category pages only; the all-watches view has no banner.
              key: the picture is replaced, and revealed again, when the visitor changes category. */}
          {category && (
            <ImageReveal
              key={category.id}
              className="hidden aspect-5/2 overflow-hidden bg-forest md:col-span-7 md:block"
            >
              {category.imageUrl ? (
                <img
                  src={category.imageUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
              ) : (
                <SiteImage
                  name="collection-fallback"
                  alt=""
                  sizes="(min-width: 1280px) 720px, 55vw"
                  className="size-full object-cover"
                />
              )}
            </ImageReveal>
          )}
        </div>
        {categories.length > 0 && (
          <nav className="mt-8 flex flex-wrap gap-2" aria-label={t('catalog', 'category')}>
            <CategoryChip
              to={`/${locale}/shop`}
              active={!category}
              label={t('catalog', 'allProducts')}
            />
            {categories.map((c) => (
              <CategoryChip
                key={c.id}
                to={`/${locale}/shop/${c.slug}`}
                active={category?.id === c.id}
                label={pick(c, 'name', locale)}
              />
            ))}
          </nav>
        )}
      </header>

      <CatalogToolbar total={meta.total} />

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12">
        <aside className="lg:sticky lg:top-28 lg:col-span-3 lg:self-start">
          <button
            type="button"
            className="mb-4 flex min-h-11 items-center gap-2 text-sm font-medium text-forest lg:hidden"
            aria-expanded={filtersOpen}
            aria-controls="catalog-filters"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {filtersOpen ? t('catalog', 'hideFilters') : t('catalog', 'showFilters')}
          </button>
          <div id="catalog-filters" className={`${filtersOpen ? 'block' : 'hidden'} lg:block`}>
            <CatalogFilters brands={brands} />
          </div>
        </aside>

        <div className="lg:col-span-9">
          {products.length === 0 ? (
            <EmptyState title={t('catalog', 'noResults')} illustrated />
          ) : (
            <>
              <h2 className="sr-only">{t('catalog', 'title')}</h2>
              <ProductGrid products={products} />
              <Pagination meta={meta} />
            </>
          )}
        </div>
      </div>
    </Container>
  );
}

function CategoryChip({ to, active, label }: { to: string; active: boolean; label: string }) {
  return (
    <a
      href={to}
      aria-current={active ? 'page' : undefined}
      className={`inline-flex min-h-11 items-center border px-4 text-sm transition-colors ${active ? 'border-forest bg-forest text-ivory' : 'border-line bg-white text-charcoal hover:border-forest hover:text-forest'}`}
    >
      {label}
    </a>
  );
}

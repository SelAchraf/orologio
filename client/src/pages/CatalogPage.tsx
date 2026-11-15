import { useState } from 'react';
import { useLoaderData, useRouteLoaderData } from 'react-router';
import { SlidersHorizontal } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Brand, Category, PageMeta, Product } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { EmptyState } from '@/components/ui/States';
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
    <Container className="py-10 sm:py-14">
      <header className="mb-8">
        <p className="text-xs tracking-[0.3em] text-muted uppercase">{t('catalog', 'title')}</p>
        <h1 className="mt-2 font-display text-4xl text-forest sm:text-5xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-muted">{description}</p>}
        {categories.length > 0 && (
          <nav className="mt-6 flex flex-wrap gap-2" aria-label={t('catalog', 'category')}>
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

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <button
            type="button"
            className="mb-4 flex items-center gap-2 text-sm font-medium text-forest lg:hidden"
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
            <EmptyState title={t('catalog', 'noResults')} />
          ) : (
            <>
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
      className={`border px-3 py-1.5 text-sm ${active ? 'border-forest bg-forest text-ivory' : 'border-line bg-white text-charcoal hover:border-forest'}`}
    >
      {label}
    </a>
  );
}

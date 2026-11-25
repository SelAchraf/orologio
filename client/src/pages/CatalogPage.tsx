import { useCallback, useState } from 'react';
import {
  useLoaderData,
  useLocation,
  useNavigation,
  useRouteLoaderData,
  useSearchParams,
} from 'react-router';
import { SlidersHorizontal } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { AttributeFacet, Brand, Category, PageMeta, Product } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { EmptyState } from '@/components/ui/States';
import { ProductGrid } from '@/components/product/ProductGrid';
import { CatalogFilters } from '@/features/catalog/CatalogFilters';
import { AttributeFilters } from '@/features/catalog/AttributeFilters';
import { CategoryFilter } from '@/features/catalog/CategoryFilter';
import { ActiveFilters } from '@/features/catalog/ActiveFilters';
import { FiltersDrawer } from '@/features/catalog/FiltersDrawer';
import {
  attributeFiltersFromSearchParams,
  clearAllFilters,
  hasActiveFilters,
} from '@/features/catalog/query';
import { CatalogToolbar } from '@/features/catalog/CatalogToolbar';
import { Pagination } from '@/features/catalog/Pagination';

export interface CatalogData {
  products: Product[];
  meta: PageMeta;
  brands: Brand[];
  category: Category | null;
  /** Attributes with product counts for the current filter; empty if they could not load. */
  facets: AttributeFacet[];
}

export function CatalogPage() {
  const { products, meta, brands, category, facets } = useLoaderData() as CatalogData;
  const { categories } = useRouteLoaderData('layout') as LayoutData;
  const { locale } = useLocale();
  const t = useT();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigation = useNavigation();
  // Dim the results while a filter change on this page reloads them.
  const updating =
    navigation.state === 'loading' && navigation.location.pathname === location.pathname;
  const activeCount =
    Object.values(attributeFiltersFromSearchParams(params)).reduce((n, v) => n + v.length, 0) +
    ['q', 'brand', 'min', 'max', 'stock'].filter((k) => params.has(k)).length;

  const filters = (
    <div className="space-y-8">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <p className="text-xs font-semibold tracking-[0.18em] text-muted uppercase">
          {t('catalog', 'filters')}
        </p>
        {hasActiveFilters(params) && (
          <button
            type="button"
            onClick={() => setParams(clearAllFilters(params), { preventScrollReset: true })}
            className="min-h-11 text-sm text-forest underline underline-offset-4 hover:text-forest-deep"
          >
            {t('catalog', 'clearAll')}
          </button>
        )}
      </div>
      <div>
        <CategoryFilter categories={categories} current={category} />
        <AttributeFilters facets={facets} />
      </div>
      <CatalogFilters
        key={['brand', 'min', 'max', 'stock'].map((k) => params.get(k) ?? '').join('|')}
        brands={brands}
      />
    </div>
  );

  const title = category ? pick(category, 'name', locale) : t('catalog', 'allProducts');
  const description = category ? pick(category, 'description', locale) : null;
  usePageMeta(title, description ?? t('meta', 'tagline'));

  return (
    <Container className="pt-page">
      <header className="mb-10">
        <h1 className="font-display text-display-2 text-forest">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-muted">{description}</p>}
      </header>

      <CatalogToolbar total={meta.total} />

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        <aside
          className="hidden lg:sticky lg:top-28 lg:col-span-3 lg:block lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto lg:pe-2"
          aria-label={t('catalog', 'filters')}
        >
          {filters}
        </aside>

        <div
          className={`transition-opacity duration-200 lg:col-span-9 ${updating ? 'opacity-60' : ''}`}
          aria-busy={updating}
        >
          <button
            type="button"
            className="mb-4 flex min-h-11 items-center gap-2 border border-line bg-white px-4 text-sm font-medium text-forest transition-colors hover:border-forest lg:hidden"
            aria-haspopup="dialog"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(true)}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {t('catalog', 'showFilters')}
            {activeCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-forest px-1.5 text-[11px] text-ivory tabular-nums">
                {activeCount}
              </span>
            )}
          </button>
          <FiltersDrawer open={filtersOpen} onClose={closeFilters} total={meta.total}>
            {filters}
          </FiltersDrawer>
          <ActiveFilters facets={facets} brands={brands} />
          {products.length === 0 ? (
            <EmptyState title={t('catalog', 'noResults')} />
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

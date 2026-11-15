import type { Gender, ProductQuery, SortOption } from '@/types/catalog';

const SORTS: SortOption[] = ['newest', 'price_asc', 'price_desc', 'name_asc'];
const GENDERS: Gender[] = ['MEN', 'WOMEN', 'UNISEX'];

/** Reads catalog filters from URL search params. Invalid values are ignored. */
export function queryFromSearchParams(
  params: URLSearchParams,
  fixed: Partial<ProductQuery> = {},
): ProductQuery {
  const page = Number(params.get('page'));
  const sort = params.get('sort');
  const gender = params.get('gender');
  const money = (v: string | null) => (v && /^\d{1,10}(\.\d{1,2})?$/.test(v) ? v : undefined);
  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: 12,
    search: params.get('q')?.trim() || undefined,
    brand: params.get('brand') || undefined,
    gender: GENDERS.includes(gender as Gender) ? (gender as Gender) : undefined,
    minPrice: money(params.get('min')),
    maxPrice: money(params.get('max')),
    inStock: params.get('stock') === '1' || undefined,
    sort: SORTS.includes(sort as SortOption) ? (sort as SortOption) : 'newest',
    ...fixed,
  };
}

export function hasActiveFilters(params: URLSearchParams) {
  return ['q', 'brand', 'gender', 'min', 'max', 'stock'].some((k) => params.has(k));
}

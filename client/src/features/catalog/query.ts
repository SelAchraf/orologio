import type { AttributeFilters, ProductQuery, SortOption } from '@/types/catalog';

const SORTS: SortOption[] = ['newest', 'price_asc', 'price_desc', 'name_asc'];

/** URL parameters with a fixed meaning; every other parameter is an attribute filter (D-027). */
const STANDARD_KEYS = ['q', 'brand', 'min', 'max', 'stock', 'sort', 'page'];
/** Standard parameters that narrow the results (sort and page do not). */
const FILTER_KEYS = ['q', 'brand', 'min', 'max', 'stock'];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Attribute filters from the URL: ?gender=men,unisex&movement=automatic. */
export function attributeFiltersFromSearchParams(params: URLSearchParams): AttributeFilters {
  const filters: AttributeFilters = {};
  for (const key of new Set(params.keys())) {
    if (STANDARD_KEYS.includes(key) || !SLUG.test(key)) continue;
    const values = params
      .getAll(key)
      .flatMap((v) => v.split(','))
      .map((v) => v.trim().toLowerCase())
      .filter((v) => SLUG.test(v));
    if (values.length) filters[key] = [...new Set(values)];
  }
  return filters;
}

/** Reads catalog filters from URL search params. Invalid values are ignored. */
export function queryFromSearchParams(
  params: URLSearchParams,
  fixed: Partial<ProductQuery> = {},
): ProductQuery {
  const page = Number(params.get('page'));
  const sort = params.get('sort');
  const money = (v: string | null) => (v && /^\d{1,10}(\.\d{1,2})?$/.test(v) ? v : undefined);
  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: 12,
    search: params.get('q')?.trim() || undefined,
    brand: params.get('brand') || undefined,
    minPrice: money(params.get('min')),
    maxPrice: money(params.get('max')),
    inStock: params.get('stock') === '1' || undefined,
    sort: SORTS.includes(sort as SortOption) ? (sort as SortOption) : 'newest',
    attributes: attributeFiltersFromSearchParams(params),
    ...fixed,
  };
}

export function hasActiveFilters(params: URLSearchParams) {
  return (
    FILTER_KEYS.some((k) => params.has(k)) ||
    Object.keys(attributeFiltersFromSearchParams(params)).length > 0
  );
}

/** Toggles one attribute value in the URL and returns to the first page. */
export function toggleAttributeValue(
  params: URLSearchParams,
  attribute: string,
  value: string,
): URLSearchParams {
  const next = new URLSearchParams(params);
  const current = attributeFiltersFromSearchParams(params)[attribute] ?? [];
  const values = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  if (values.length) next.set(attribute, values.join(','));
  else next.delete(attribute);
  next.delete('page');
  return next;
}

/** Removes every filter (search, brand, price, stock, attributes); keeps the sort order. */
export function clearAllFilters(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const key of [...FILTER_KEYS, 'page']) next.delete(key);
  for (const key of Object.keys(attributeFiltersFromSearchParams(params))) next.delete(key);
  return next;
}

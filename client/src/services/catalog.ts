import { api } from './api';
import type {
  AttributeFacet,
  Brand,
  Category,
  FaqItem,
  InfoPage,
  PageLink,
  PageMeta,
  Product,
  ProductQuery,
  StoreSettings,
} from '@/types/catalog';

const V1 = '/v1';

export async function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  const { data } = await api.get<{ categories: Category[] }>(`${V1}/categories`, { signal });
  return data.categories;
}

export async function fetchBrands(signal?: AbortSignal): Promise<Brand[]> {
  const { data } = await api.get<{ brands: Brand[] }>(`${V1}/brands`, { signal });
  return data.brands;
}

/** Query parameters for a catalog request; attribute filters become `slug=value1,value2`. */
function productParams({ attributes, ...query }: ProductQuery) {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '' || value === false) continue;
    params[key] = typeof value === 'boolean' ? String(value) : value;
  }
  for (const [slug, values] of Object.entries(attributes ?? {})) {
    if (values.length && !(slug in params)) params[slug] = values.join(',');
  }
  return params;
}

export async function fetchProducts(
  query: ProductQuery,
  signal?: AbortSignal,
): Promise<{ products: Product[]; meta: PageMeta }> {
  const params = productParams(query);
  const { data } = await api.get<{ products: Product[]; meta: PageMeta }>(`${V1}/products`, {
    params,
    signal,
  });
  return data;
}

/** Every attribute and value with product counts for the given catalog filter. */
export async function fetchAttributeFacets(
  query: ProductQuery,
  signal?: AbortSignal,
): Promise<AttributeFacet[]> {
  const { page: _page, pageSize: _size, sort: _sort, ...filters } = query;
  const { data } = await api.get<{ attributes: AttributeFacet[] }>(`${V1}/attributes`, {
    params: productParams(filters),
    signal,
  });
  return data.attributes;
}

export async function fetchProduct(slug: string, signal?: AbortSignal): Promise<Product> {
  const { data } = await api.get<{ product: Product }>(
    `${V1}/products/${encodeURIComponent(slug)}`,
    { signal },
  );
  return data.product;
}

export async function fetchSettings(signal?: AbortSignal): Promise<StoreSettings> {
  const { data } = await api.get<{ settings: StoreSettings }>(`${V1}/settings`, { signal });
  return data.settings;
}

/** A published page; the FAQ page also carries its published questions (D-037). */
export async function fetchPage(
  key: string,
  signal?: AbortSignal,
): Promise<{ page: InfoPage; faq: FaqItem[] }> {
  const { data } = await api.get<{ page: InfoPage; faq?: FaqItem[] }>(
    `${V1}/pages/${encodeURIComponent(key)}`,
    { signal },
  );
  return { page: data.page, faq: data.faq ?? [] };
}

/** Keys and titles of the published pages, in page order. */
export async function fetchPublishedPages(signal?: AbortSignal): Promise<PageLink[]> {
  const { data } = await api.get<{ pages: PageLink[] }>(`${V1}/pages`, { signal });
  return data.pages;
}

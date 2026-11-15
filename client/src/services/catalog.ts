import { api } from './api';
import type {
  Brand,
  Category,
  InfoPage,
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

export async function fetchProducts(
  query: ProductQuery,
  signal?: AbortSignal,
): Promise<{ products: Product[]; meta: PageMeta }> {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '' || value === false) continue;
    params[key] = typeof value === 'boolean' ? String(value) : value;
  }
  const { data } = await api.get<{ products: Product[]; meta: PageMeta }>(`${V1}/products`, {
    params,
    signal,
  });
  return data;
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

export async function fetchPage(key: string, signal?: AbortSignal): Promise<InfoPage> {
  const { data } = await api.get<{ page: InfoPage }>(`${V1}/pages/${encodeURIComponent(key)}`, {
    signal,
  });
  return data.page;
}

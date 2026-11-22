import type { PageMeta, Product, ProductQuery } from '@/types/catalog';

/** Products shown in the home "Sélection" section. */
export const HOME_SELECTION_SIZE = 8;

type FetchProducts = (
  query: ProductQuery,
  signal?: AbortSignal,
) => Promise<{ products: Product[]; meta: PageMeta }>;

/**
 * The home "Sélection" (D-038): featured products, or the newest published products when none is
 * featured, so the section is never empty while the catalog has products.
 */
export async function loadHomeSelection(
  fetchProducts: FetchProducts,
  signal?: AbortSignal,
): Promise<Product[]> {
  const featured = await fetchProducts({ featured: true, pageSize: HOME_SELECTION_SIZE }, signal);
  if (featured.products.length > 0) return featured.products;
  const newest = await fetchProducts({ sort: 'newest', pageSize: HOME_SELECTION_SIZE }, signal);
  return newest.products;
}

import { describe, expect, it, vi } from 'vitest';
import type { PageMeta, Product, ProductQuery } from '@/types/catalog';
import { HOME_SELECTION_SIZE, loadHomeSelection } from './home-selection';

const product = (id: string) => ({ id }) as Product;
const meta = { page: 1, pageSize: 8, total: 0, totalPages: 0 } as unknown as PageMeta;

function fakeFetch(results: { featured: Product[]; newest: Product[] }) {
  return vi.fn(async (query: ProductQuery) => ({
    products: query.featured ? results.featured : results.newest,
    meta,
  }));
}

describe('loadHomeSelection', () => {
  it('returns featured products and does not ask for the newest ones', async () => {
    const fetch = fakeFetch({ featured: [product('f1'), product('f2')], newest: [product('n1')] });
    const products = await loadHomeSelection(fetch);
    expect(products.map((p) => p.id)).toEqual(['f1', 'f2']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      { featured: true, pageSize: HOME_SELECTION_SIZE },
      undefined,
    );
  });

  it('falls back to the newest published products when none is featured', async () => {
    const fetch = fakeFetch({ featured: [], newest: [product('n1'), product('n2')] });
    const signal = new AbortController().signal;
    const products = await loadHomeSelection(fetch, signal);
    expect(products.map((p) => p.id)).toEqual(['n1', 'n2']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith(
      { sort: 'newest', pageSize: HOME_SELECTION_SIZE },
      signal,
    );
  });

  it('asks for up to 8 products', () => {
    expect(HOME_SELECTION_SIZE).toBe(8);
  });

  it('returns an empty list when the catalog has no products', async () => {
    const fetch = fakeFetch({ featured: [], newest: [] });
    expect(await loadHomeSelection(fetch)).toEqual([]);
  });
});

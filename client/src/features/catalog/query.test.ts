import { describe, expect, it } from 'vitest';
import {
  attributeFiltersFromSearchParams,
  clearAllFilters,
  hasActiveFilters,
  queryFromSearchParams,
  toggleAttributeValue,
} from './query';

const params = (s: string) => new URLSearchParams(s);

describe('catalog URL state', () => {
  it('reads attribute filters from every non-standard parameter', () => {
    expect(
      attributeFiltersFromSearchParams(
        params('gender=MEN,unisex&movement=automatic&brand=x&page=2&sort=newest&bad_key=1'),
      ),
    ).toEqual({ gender: ['men', 'unisex'], movement: ['automatic'] });
  });

  it('builds the product query with attribute filters and a fixed category', () => {
    const q = queryFromSearchParams(params('strap=leather&min=100&page=3'), { category: 'diver' });
    expect(q).toMatchObject({
      page: 3,
      minPrice: '100',
      category: 'diver',
      attributes: { strap: ['leather'] },
    });
  });

  it('toggles a value, drops empty attributes and resets the page', () => {
    const added = toggleAttributeValue(params('gender=men&page=4'), 'gender', 'women');
    expect(added.get('gender')).toBe('men,women');
    expect(added.has('page')).toBe(false);
    const removed = toggleAttributeValue(params('gender=men'), 'gender', 'men');
    expect(removed.has('gender')).toBe(false);
  });

  it('clears every filter but keeps the sort order', () => {
    const p = params(
      'q=seiko&brand=x&min=1&stock=1&gender=men&movement=quartz&sort=price_asc&page=2',
    );
    expect(hasActiveFilters(p)).toBe(true);
    const cleared = clearAllFilters(p);
    expect(cleared.toString()).toBe('sort=price_asc');
    expect(hasActiveFilters(cleared)).toBe(false);
  });
});

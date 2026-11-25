import { describe, expect, it } from 'vitest';
import { getPageItems } from './pagination';

const E = 'ellipsis' as const;

describe('getPageItems', () => {
  it('returns the single page when total is 1', () => {
    expect(getPageItems(1, 1)).toEqual([1]);
  });

  it('lists every page without an ellipsis when total fits (2 * siblings + 5)', () => {
    expect(getPageItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(getPageItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(getPageItems(7, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(getPageItems(3, 5, 0)).toEqual([1, 2, 3, 4, 5]);
  });

  it('windows the start of a long list', () => {
    expect(getPageItems(1, 99)).toEqual([1, 2, 3, 4, 5, E, 99]);
    expect(getPageItems(2, 99)).toEqual([1, 2, 3, 4, 5, E, 99]);
  });

  it('windows the middle of a long list', () => {
    expect(getPageItems(50, 99)).toEqual([1, E, 49, 50, 51, E, 99]);
    expect(getPageItems(6, 99, 2)).toEqual([1, E, 4, 5, 6, 7, 8, E, 99]);
  });

  it('windows the end of a long list', () => {
    expect(getPageItems(99, 99)).toEqual([1, E, 95, 96, 97, 98, 99]);
    expect(getPageItems(98, 99)).toEqual([1, E, 95, 96, 97, 98, 99]);
  });

  it('never hides a single page behind an ellipsis', () => {
    // Window 3–5 would leave only page 2 hidden: show it instead.
    expect(getPageItems(4, 99)).toEqual([1, 2, 3, 4, 5, E, 99]);
    expect(getPageItems(96, 99)).toEqual([1, E, 95, 96, 97, 98, 99]);
    expect(getPageItems(3, 99, 0)).toEqual([1, 2, 3, E, 99]);
    // One step further, two pages are hidden and the ellipsis is used.
    expect(getPageItems(5, 99)).toEqual([1, E, 4, 5, 6, E, 99]);
    expect(getPageItems(95, 99)).toEqual([1, E, 94, 95, 96, E, 99]);
  });

  it('keeps a constant number of items once total is large enough', () => {
    for (const siblings of [0, 1, 2]) {
      for (const total of [2 * siblings + 6, 40, 99]) {
        for (let current = 1; current <= total; current++) {
          const items = getPageItems(current, total, siblings);
          expect(items).toHaveLength(2 * siblings + 5);
          expect(items[0]).toBe(1);
          expect(items.at(-1)).toBe(total);
          expect(items).toContain(current);
          // An ellipsis always stands for at least two pages.
          items.forEach((item, i) => {
            if (item !== E) return;
            const before = items[i - 1] as number;
            const after = items[i + 1] as number;
            expect(after - before).toBeGreaterThan(2);
          });
        }
      }
    }
  });

  it('clamps an out-of-range current page', () => {
    expect(getPageItems(0, 99)).toEqual(getPageItems(1, 99));
    expect(getPageItems(-5, 99)).toEqual(getPageItems(1, 99));
    expect(getPageItems(500, 99)).toEqual(getPageItems(99, 99));
    expect(getPageItems(Number.NaN, 99)).toEqual(getPageItems(1, 99));
    expect(getPageItems(3, 0)).toEqual([1]);
  });
});

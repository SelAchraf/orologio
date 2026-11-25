export type PageItem = number | 'ellipsis';

/**
 * Windowed list of page numbers for a pagination bar, e.g.
 * `getPageItems(6, 99)` → `[1, 'ellipsis', 5, 6, 7, 'ellipsis', 99]`.
 *
 * - The first and last pages are always shown, with `siblings` pages on each side of `current`.
 * - An ellipsis never hides a single page: that page number is shown instead.
 * - Once `total` exceeds `2 * siblings + 5`, the list always has exactly that many items, so the
 *   bar keeps the same width while paging. Below that, every page is listed.
 * - An out-of-range `current` is clamped to `1…total`.
 */
export function getPageItems(current: number, total: number, siblings = 1): PageItem[] {
  const last = Math.max(1, Math.floor(total));
  const side = Math.max(0, Math.floor(siblings));
  const page = Math.min(Math.max(1, Math.floor(current) || 1), last);
  const slots = 2 * side + 5;

  if (last <= slots) return range(1, last);

  // Pages shown at one end when the window touches it: first/last + the window + the page an
  // ellipsis would otherwise hide alone.
  const edgeCount = 2 * side + 3;
  if (page <= side + 3) return [...range(1, edgeCount), 'ellipsis', last];
  if (page >= last - side - 2) return [1, 'ellipsis', ...range(last - edgeCount + 1, last)];
  return [1, 'ellipsis', ...range(page - side, page + side), 'ellipsis', last];
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

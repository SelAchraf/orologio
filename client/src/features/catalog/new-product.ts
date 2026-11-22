/** How long after publication a product carries the "Nouveau" badge (D-038). */
export const NEW_PRODUCT_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * True while `publishedAt` is at most NEW_PRODUCT_DAYS old (inclusive).
 * A date slightly ahead of `now` counts as new: it comes from a product published moments ago on a
 * server whose clock runs ahead of the browser's. Missing or unreadable dates are never new.
 */
export function isNewProduct(publishedAt: string | null | undefined, now: Date = new Date()) {
  if (!publishedAt) return false;
  const published = Date.parse(publishedAt);
  if (Number.isNaN(published)) return false;
  return now.getTime() - published <= NEW_PRODUCT_DAYS * DAY_MS;
}

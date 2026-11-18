/**
 * Images to show for the selected variant (D-029), keeping the product's sortOrder:
 * the variant's own images first, then the shared images (no variant), never the images of other
 * variants. A variant without images of its own shows the shared images; with none of those either,
 * every image is shown so the gallery is never empty. Without a variant, every image is shown.
 */
export function imagesForVariant<T extends { variantId?: string | null }>(
  images: T[],
  variantId: string | null | undefined,
): T[] {
  if (!variantId) return images;
  const own = images.filter((image) => image.variantId === variantId);
  const shared = images.filter((image) => !image.variantId);
  if (own.length) return [...own, ...shared];
  if (shared.length) return shared;
  return images;
}

import { MONEY_PATTERN } from '@/lib/format';
import type { VariantInput } from '@/types/admin';

export const SLUG_HTML_PATTERN = '[a-z0-9]+(-[a-z0-9]+)*';
export const textareaClass =
  'w-full border border-line bg-white px-3 py-2.5 text-base focus-visible:border-forest sm:text-sm';

export function text(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim();
}

/** Reads the fields rendered by <VariantFields>; returns null when the price is not a valid amount. */
export function readVariant(form: FormData): (VariantInput & { stockQuantity: number }) | null {
  const price = text(form, 'price');
  if (!MONEY_PATTERN.test(price)) return null;
  const barcodes = form.getAll('barcodes').map(String);
  return {
    sku: text(form, 'sku'),
    nameFr: text(form, 'variantNameFr'),
    nameAr: text(form, 'variantNameAr'),
    price,
    stockQuantity: Math.max(0, Math.floor(Number(text(form, 'stockQuantity')) || 0)),
    sortOrder: Math.max(0, Math.floor(Number(text(form, 'sortOrder')) || 0)),
    isActive: form.get('isActive') === 'on',
    isDefault: false,
    // Chips of the "Codes-barres" field (D-043), already normalized; sent only when present.
    ...(barcodes.length ? { barcodes } : {}),
  };
}

/** Upload limits mirrored from the server's image middleware (checked again there). */
export const MAX_BYTES = 5 * 1024 * 1024;
export const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

import type { Product, Variant } from '@/types/catalog';
import type { Quote } from '@/types/order';
import { imagesForVariant } from '@/features/catalog/variant-images';

/** Per-line cap in the browser; the server enforces its own limits and stock. */
export const MAX_QUANTITY = 10;
export const STORAGE_KEY = 'orologio:cart';

/** Stored cart line. Names, image and price are display snapshots; the server re-prices at checkout. */
export interface CartItem {
  variantId: string;
  productId: string;
  slug: string;
  productNameAr: string;
  productNameFr: string;
  variantNameAr: string;
  variantNameFr: string;
  sku: string;
  imageUrl: string | null;
  price: string;
  quantity: number;
  /** Set after a server quote when the line cannot be ordered as is. */
  issue?: 'UNAVAILABLE' | 'INSUFFICIENT_STOCK' | 'PRICE_CHANGED';
  availableQuantity?: number;
}

export type CartAction =
  | { type: 'add'; product: Product; variant: Variant; quantity: number }
  | { type: 'remove'; variantId: string }
  | { type: 'setQuantity'; variantId: string; quantity: number }
  | { type: 'removeUnavailable' }
  | { type: 'applyQuote'; quote: Quote }
  | { type: 'clear' };

function clampQuantity(q: number) {
  return Math.max(1, Math.min(MAX_QUANTITY, Math.floor(q)));
}

export function cartReducer(items: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'add': {
      const { product, variant } = action;
      const existing = items.find((i) => i.variantId === variant.id);
      if (existing) {
        return items.map((i) =>
          i.variantId === variant.id
            ? { ...i, quantity: clampQuantity(i.quantity + action.quantity), issue: undefined }
            : i,
        );
      }
      return [
        ...items,
        {
          variantId: variant.id,
          productId: product.id,
          slug: product.slug,
          productNameAr: product.nameAr,
          productNameFr: product.nameFr,
          variantNameAr: variant.nameAr,
          variantNameFr: variant.nameFr,
          sku: variant.sku,
          // The selected variant's first image (D-029).
          imageUrl: imagesForVariant(product.images, variant.id)[0]?.url ?? null,
          price: variant.price,
          quantity: clampQuantity(action.quantity),
        },
      ];
    }
    case 'remove':
      return items.filter((i) => i.variantId !== action.variantId);
    case 'setQuantity':
      return items.map((i) =>
        i.variantId === action.variantId ? { ...i, quantity: clampQuantity(action.quantity) } : i,
      );
    case 'removeUnavailable':
      return items.filter((i) => i.issue !== 'UNAVAILABLE');
    case 'applyQuote': {
      const unavailable = new Set(action.quote.unavailableVariantIds);
      const quoted = new Map(action.quote.items.map((q) => [q.variantId, q]));
      return items.map((item) => {
        if (unavailable.has(item.variantId)) return { ...item, issue: 'UNAVAILABLE' };
        const q = quoted.get(item.variantId);
        if (!q) return item;
        const priceChanged = Number(q.unitPrice) !== Number(item.price);
        const next: CartItem = {
          ...item,
          productNameAr: q.productNameAr,
          productNameFr: q.productNameFr,
          variantNameAr: q.variantNameAr,
          variantNameFr: q.variantNameFr,
          imageUrl: q.imageUrl ?? item.imageUrl,
          price: q.unitPrice,
          availableQuantity: q.availableQuantity,
          issue: undefined,
        };
        if (q.insufficientStock) {
          // Shrink to what is available; a line with nothing left becomes unavailable.
          if (q.availableQuantity <= 0) return { ...next, issue: 'UNAVAILABLE' };
          return {
            ...next,
            quantity: clampQuantity(q.availableQuantity),
            issue: 'INSUFFICIENT_STOCK',
          };
        }
        return priceChanged ? { ...next, issue: 'PRICE_CHANGED' } : next;
      });
    }
    case 'clear':
      return [];
  }
}

export function cartCount(items: CartItem[]) {
  return items.reduce((n, i) => n + i.quantity, 0);
}

/** Display-only subtotal; the authoritative amount comes from the server quote. */
export function cartSubtotal(items: CartItem[]) {
  return items
    .filter((i) => i.issue !== 'UNAVAILABLE')
    .reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);
}

export function hasBlockingIssue(items: CartItem[]) {
  return items.some((i) => i.issue === 'UNAVAILABLE');
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.variantId === 'string' &&
    typeof v.productId === 'string' &&
    typeof v.slug === 'string' &&
    typeof v.sku === 'string' &&
    typeof v.price === 'string' &&
    typeof v.quantity === 'number' &&
    v.quantity >= 1
  );
}

export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCartItem).map((i) => ({ ...i, quantity: clampQuantity(i.quantity) }));
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable: the cart lives for this page only */
  }
}

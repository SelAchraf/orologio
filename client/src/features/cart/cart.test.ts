import { describe, expect, it } from 'vitest';
import { cartCount, cartReducer, cartSubtotal, MAX_QUANTITY, type CartItem } from './cart';
import type { Product, Variant } from '@/types/catalog';
import type { Quote } from '@/types/order';

const variant: Variant = {
  id: 'v1',
  sku: 'SKU-1',
  nameAr: 'فولاذ',
  nameFr: 'Acier',
  price: '12000.5',
  stockQuantity: 5,
  isDefault: true,
  isActive: true,
  sortOrder: 0,
};
const product: Product = {
  id: 'p1',
  slug: 'montre',
  nameAr: 'ساعة',
  nameFr: 'Montre',
  descriptionAr: '',
  descriptionFr: '',
  gender: 'UNISEX',
  isFeatured: false,
  publishedAt: null,
  brand: null,
  categories: [],
  attributeValues: [],
  images: [{ id: 'i', url: 'https://img.test/1.jpg', altAr: null, altFr: null, sortOrder: 0 }],
  variants: [variant],
  priceFrom: '12000.5',
  inStock: true,
};

describe('cartReducer', () => {
  it('adds, merges and caps quantities, and removes lines', () => {
    let items = cartReducer([], { type: 'add', product, variant, quantity: 2 });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      variantId: 'v1',
      quantity: 2,
      imageUrl: product.images[0]!.url,
    });
    items = cartReducer(items, { type: 'add', product, variant, quantity: 20 });
    expect(items[0]!.quantity).toBe(MAX_QUANTITY);
    items = cartReducer(items, { type: 'setQuantity', variantId: 'v1', quantity: 0 });
    expect(items[0]!.quantity).toBe(1);
    expect(cartCount(items)).toBe(1);
    expect(cartSubtotal(items)).toBe(12000.5);
    expect(cartReducer(items, { type: 'remove', variantId: 'v1' })).toEqual([]);
  });

  it('applies a server quote: price updates, stock shrink, unavailable flag', () => {
    const base: CartItem[] = [
      cartReducer([], { type: 'add', product, variant, quantity: 4 })[0]!,
      { ...cartReducer([], { type: 'add', product, variant, quantity: 1 })[0]!, variantId: 'gone' },
    ];
    const quote: Quote = {
      items: [
        {
          variantId: 'v1',
          productId: 'p1',
          slug: 'montre',
          productNameAr: 'ساعة',
          productNameFr: 'Montre (2026)',
          variantNameAr: 'فولاذ',
          variantNameFr: 'Acier',
          sku: 'SKU-1',
          imageUrl: null,
          unitPrice: '13000',
          quantity: 4,
          lineTotal: '52000',
          availableQuantity: 2,
          insufficientStock: true,
        },
      ],
      unavailableVariantIds: ['gone'],
      subtotal: '52000',
      delivery: null,
      deliveryFee: null,
      total: null,
    };
    const items = cartReducer(base, { type: 'applyQuote', quote });
    expect(items[0]).toMatchObject({
      price: '13000',
      productNameFr: 'Montre (2026)',
      quantity: 2,
      issue: 'INSUFFICIENT_STOCK',
      imageUrl: product.images[0]!.url,
    });
    expect(items[1]!.issue).toBe('UNAVAILABLE');
    expect(cartSubtotal(items)).toBe(26000);
    expect(cartReducer(items, { type: 'removeUnavailable' })).toHaveLength(1);
  });
});

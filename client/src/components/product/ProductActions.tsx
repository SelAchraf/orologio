import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Product, Variant } from '@/types/catalog';
import { useCart } from '@/features/cart/useCart';
import { MAX_QUANTITY } from '@/features/cart/cart';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/toast-context';
import { QuantityStepper } from '@/components/cart/QuantityStepper';

/** Quantity and add-to-cart (PROJECT §4.3). Mount with key={variant.id} so state resets per variant. */
export function ProductActions({ product, variant }: { product: Product; variant: Variant }) {
  const { locale } = useLocale();
  const t = useT();
  const { dispatch } = useCart();
  const toast = useToast();

  const [quantity, setQuantity] = useState(1);
  const outOfStock = variant.stockQuantity <= 0;
  const max = Math.max(1, Math.min(MAX_QUANTITY, variant.stockQuantity));

  return (
    <div className="space-y-4">
      {!outOfStock && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label htmlFor="quantity" className="text-sm font-medium text-charcoal">
            {t('product', 'quantity')}
          </label>
          <QuantityStepper
            id="quantity"
            value={quantity}
            onChange={setQuantity}
            max={max}
            label={t('product', 'quantity')}
          />
          {max < MAX_QUANTITY && (
            <span className="text-xs text-muted">{t('product', 'maxQuantity', { max })}</span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="button"
          className="flex-1"
          disabled={outOfStock}
          onClick={() => {
            dispatch({ type: 'add', product, variant, quantity });
            // The toast's live region announces it; no second status line here (D-050).
            toast.show({
              title: t('product', 'addedToCart'),
              description: t('product', 'addedToCartItem', {
                name: pick(product, 'name', locale),
                quantity,
              }),
              action: { label: t('product', 'viewCart'), to: paths.cart(locale) },
            });
          }}
        >
          <ShoppingBag className="size-4" aria-hidden="true" />
          {outOfStock ? t('product', 'outOfStock') : t('product', 'addToCart')}
        </Button>
      </div>
    </div>
  );
}

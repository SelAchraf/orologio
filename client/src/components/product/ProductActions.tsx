import { useState } from 'react';
import { Link, useRouteLoaderData } from 'react-router';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { paths } from '@/lib/paths';
import { productMessage, whatsappUrl } from '@/lib/whatsapp';
import type { Product, Variant } from '@/types/catalog';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { useCart } from '@/features/cart/useCart';
import { MAX_QUANTITY } from '@/features/cart/cart';
import { Button } from '@/components/ui/Button';
import { QuantityStepper } from '@/components/cart/QuantityStepper';

/** Quantity, add-to-cart, and the product-level WhatsApp action (PROJECT §4.3, §4.6). Mount with key={variant.id} so state resets per variant. */
export function ProductActions({ product, variant }: { product: Product; variant: Variant }) {
  const { locale } = useLocale();
  const t = useT();
  const { dispatch } = useCart();
  const layout = useRouteLoaderData('layout') as LayoutData | undefined;
  const whatsappNumber = layout?.settings?.whatsappNumber ?? null;

  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const outOfStock = variant.stockQuantity <= 0;
  const max = Math.max(1, Math.min(MAX_QUANTITY, variant.stockQuantity));

  const name = pick(product, 'name', locale);
  const variantName = product.variants.length > 1 ? pick(variant, 'name', locale) : null;
  const productUrl = `${window.location.origin}${paths.product(locale, product.slug)}`;
  const message = productMessage({
    labels: {
      greeting: t('whatsapp', 'greeting'),
      product: t('whatsapp', 'product'),
      variant: t('whatsapp', 'variant'),
      quantity: t('whatsapp', 'quantity'),
      price: t('whatsapp', 'price'),
      link: t('whatsapp', 'link'),
    },
    productName: name,
    variantName,
    quantity,
    price: formatPrice(variant.price, locale),
    url: productUrl,
  });

  return (
    <div className="space-y-4">
      {!outOfStock && (
        <div className="flex items-center gap-4">
          <label
            htmlFor="quantity"
            className="text-xs font-medium tracking-wider text-muted uppercase"
          >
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
            setAdded(true);
          }}
        >
          <ShoppingBag className="size-4" aria-hidden="true" />
          {outOfStock ? t('product', 'outOfStock') : t('product', 'addToCart')}
        </Button>
        {whatsappNumber && (
          <a
            href={whatsappUrl(whatsappNumber, message)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 border border-success px-6 py-3 text-sm font-medium tracking-wide text-success hover:bg-success hover:text-ivory"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            {t('product', 'orderWhatsapp')}
          </a>
        )}
      </div>

      <p className="min-h-5 text-sm" role="status" aria-live="polite">
        {added && (
          <>
            <span className="text-success">{t('product', 'addedToCart')}.</span>{' '}
            <Link to={paths.cart(locale)} className="underline underline-offset-4">
              {t('product', 'viewCart')}
            </Link>
          </>
        )}
      </p>
      {whatsappNumber && <p className="text-xs text-muted">{t('product', 'whatsappHint')}</p>}
    </div>
  );
}

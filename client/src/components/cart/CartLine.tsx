import { Link } from 'react-router';
import { X } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { paths } from '@/lib/paths';
import type { CartItem } from '@/features/cart/cart';
import { QuantityStepper } from './QuantityStepper';
import { cdnImage } from '@/lib/image';

export function CartLine({
  item,
  onQuantity,
  onRemove,
}: {
  item: CartItem;
  onQuantity: (q: number) => void;
  onRemove: () => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  const name = pick(item, 'productName', locale);
  const variantName = pick(item, 'variantName', locale);
  const unavailable = item.issue === 'UNAVAILABLE';

  return (
    <li className={`flex gap-4 py-6 ${unavailable ? 'opacity-70' : ''}`}>
      {/* Same destination as the name link below: kept out of the tab order and screen readers. */}
      <Link
        to={paths.product(locale, item.slug)}
        tabIndex={-1}
        aria-hidden="true"
        className="group block w-24 shrink-0 sm:w-28"
      >
        <div className="aspect-4/5 overflow-hidden bg-white">
          {item.imageUrl ? (
            <img
              src={cdnImage(item.imageUrl, 240)}
              alt=""
              className="size-full object-cover transition-transform duration-500 ease-out-soft group-hover:scale-[1.03] motion-reduce:transform-none"
              loading="lazy"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-xs text-muted">
              {t('product', 'noImage')}
            </div>
          )}
        </div>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={paths.product(locale, item.slug)}
              className="link-draw font-display text-xl leading-tight text-forest"
            >
              {name}
            </Link>
            {variantName && <p className="text-sm text-muted">{variantName}</p>}
            <p className="text-xs text-muted">
              <span dir="ltr">{item.sku}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onRemove}
            className="-me-3 -mt-3 p-3 text-muted transition-colors hover:text-danger"
            aria-label={`${t('cart', 'remove')}: ${name}`}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {item.issue && (
          <p className="text-sm text-warning" role="status">
            {item.issue === 'UNAVAILABLE' && t('cart', 'unavailable')}
            {item.issue === 'PRICE_CHANGED' && t('cart', 'priceChanged')}
            {item.issue === 'INSUFFICIENT_STOCK' &&
              t('cart', 'insufficientStock', { available: item.availableQuantity ?? 0 })}
          </p>
        )}

        {!unavailable && (
          <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
            <QuantityStepper
              id={`qty-${item.variantId}`}
              value={item.quantity}
              onChange={onQuantity}
              max={Math.min(item.availableQuantity ?? Number.MAX_SAFE_INTEGER, 10)}
              label={`${t('product', 'quantity')}: ${name}`}
            />
            <div className="text-end">
              <p className="text-xs text-muted">
                {formatPrice(item.price, locale)} × {item.quantity}
              </p>
              <p className="font-medium tabular-nums">
                {formatPrice(Number(item.price) * item.quantity, locale)}
              </p>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

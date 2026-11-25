import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useCart } from '@/features/cart/useCart';
import { cartSubtotal, hasBlockingIssue } from '@/features/cart/cart';
import { quoteOrder } from '@/services/orders';
import { Container } from '@/components/ui/Container';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/States';
import { CartLine } from '@/components/cart/CartLine';

export function CartPage() {
  const { locale } = useLocale();
  const t = useT();
  const { items, count, dispatch } = useCart();
  usePageMeta(t('cart', 'title'));

  // Revalidate prices and availability whenever the set of lines changes (PROJECT §4.4).
  const lineKey = items.map((i) => i.variantId).join(',');
  const [quotedKey, setQuotedKey] = useState<string | null>(null);
  const revalidating = Boolean(lineKey) && quotedKey !== lineKey;
  useEffect(() => {
    if (!lineKey) return;
    const controller = new AbortController();
    quoteOrder(
      lineKey.split(',').map((variantId) => ({ variantId, quantity: 1 })),
      null,
      controller.signal,
    )
      .then((quote) => dispatch({ type: 'applyQuote', quote }))
      .catch(() => {
        /* offline or server error: keep the stored snapshot; checkout re-validates anyway */
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuotedKey(lineKey);
      });
    return () => controller.abort();
  }, [lineKey, dispatch]);

  const subtotal = useMemo(() => cartSubtotal(items), [items]);
  const blocked = hasBlockingIssue(items);

  return (
    <Container className="pt-page">
      <Link
        to={paths.shop(locale)}
        className="group inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors hover:text-forest"
      >
        <ArrowLeft
          className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5 motion-reduce:transform-none rtl:-scale-x-100 rtl:group-hover:translate-x-0.5"
          aria-hidden="true"
        />
        {t('cart', 'continueShopping')}
      </Link>
      <h1 className="mt-2 font-display text-display-2 text-forest">{t('cart', 'title')}</h1>

      {items.length === 0 ? (
        <div className="mt-10">
          <EmptyState title={t('cart', 'empty')}>
            <ButtonLink to={paths.shop(locale)} variant="secondary">
              {t('cart', 'continueShopping')}
            </ButtonLink>
          </EmptyState>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
          <section className="lg:col-span-8" aria-label={t('cart', 'item')}>
            <p className="text-sm text-muted" aria-live="polite">
              {revalidating
                ? t('cart', 'revalidating')
                : t('cart', count === 1 ? 'itemsCount' : 'itemsCountPlural', { count })}
            </p>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {items.map((item) => (
                <CartLine
                  key={item.variantId}
                  item={item}
                  onQuantity={(quantity) =>
                    dispatch({ type: 'setQuantity', variantId: item.variantId, quantity })
                  }
                  onRemove={() => dispatch({ type: 'remove', variantId: item.variantId })}
                />
              ))}
            </ul>
            {blocked && (
              <Button
                variant="secondary"
                className="mt-6"
                onClick={() => dispatch({ type: 'removeUnavailable' })}
              >
                {t('cart', 'removeUnavailable')}
              </Button>
            )}
          </section>

          <aside className="lg:col-span-4">
            <div className="border border-line bg-white p-6 sm:p-8 lg:sticky lg:top-28">
              <h2 className="text-sm font-semibold text-forest">{t('cart', 'subtotal')}</h2>
              <p className="mt-2 font-display text-[2.25rem] leading-tight text-forest tabular-nums">
                {formatPrice(subtotal, locale)}
              </p>
              <p className="mt-3 text-sm text-muted">{t('cart', 'deliveryNote')}</p>
              {blocked ? (
                <p className="mt-6 text-sm text-warning">{t('checkout', 'fixCart')}</p>
              ) : (
                <ButtonLink to={paths.checkout(locale)} className="mt-6 w-full">
                  {t('cart', 'checkout')}
                </ButtonLink>
              )}
            </div>
          </aside>
        </div>
      )}
    </Container>
  );
}

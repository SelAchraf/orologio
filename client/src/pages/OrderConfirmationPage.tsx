import { useParams } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { loadLastOrder } from '@/features/checkout/last-order';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';

export function OrderConfirmationPage() {
  const { orderNumber = '' } = useParams();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('order', 'title'));
  const stored = loadLastOrder(orderNumber);

  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden="true" />
        <h1 className="mt-4 font-display text-4xl text-forest sm:text-5xl">
          {t('order', 'title')}
        </h1>
        <p className="mt-6 text-xs tracking-[0.3em] text-muted uppercase">
          {t('order', 'reference')}
        </p>
        <p className="mt-1 font-display text-3xl text-forest" dir="ltr">
          {orderNumber}
        </p>

        {stored ? (
          <>
            <p className="mt-6 text-charcoal">
              {t('order', 'thanks', { name: stored.order.customerName })}
            </p>
            <p className="mt-2 text-sm text-muted">
              {t('order', 'nextSteps', { phone: stored.order.customerPhone })}
            </p>
          </>
        ) : (
          <>
            <p className="mt-6 text-charcoal">{t('order', 'notFound')}</p>
            <p className="mt-2 text-sm text-muted">{t('order', 'notFoundHint')}</p>
          </>
        )}
      </div>

      {stored && (
        <div className="mx-auto mt-12 grid max-w-3xl gap-8 border border-line bg-white p-6 sm:grid-cols-2">
          <section>
            <h2 className="text-xs font-medium tracking-widest text-muted uppercase">
              {t('order', 'deliveryTo')}
            </h2>
            <address className="mt-3 text-sm not-italic">
              <p className="font-medium">{stored.order.customerName}</p>
              <p dir="ltr" className="text-start">
                {stored.order.customerPhone}
              </p>
              <p>
                {pick(stored, 'wilayaName', locale)} — {stored.order.commune}
              </p>
              <p className="whitespace-pre-line text-muted">{stored.order.address}</p>
              <p className="mt-2 text-muted">
                {t('checkout', stored.order.deliveryType === 'HOME' ? 'home' : 'stopDesk')}
              </p>
            </address>
            <p className="mt-4 text-sm">
              <span className="text-muted">{t('order', 'status')}: </span>
              {t('order', 'statusPending')}
            </p>
          </section>

          <section>
            <h2 className="text-xs font-medium tracking-widest text-muted uppercase">
              {t('order', 'items')}
            </h2>
            <ul className="mt-3 divide-y divide-line text-sm">
              {stored.order.items.map((item) => (
                <li key={item.sku} className="flex justify-between gap-4 py-2">
                  <span>
                    {pick(item, 'productName', locale)}
                    <span className="block text-xs text-muted">
                      {pick(item, 'variantName', locale)} × {item.quantity}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatPrice(item.lineTotal, locale)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">{t('checkout', 'subtotal')}</dt>
                <dd className="tabular-nums">{formatPrice(stored.order.subtotal, locale)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">{t('checkout', 'deliveryFee')}</dt>
                <dd className="tabular-nums">{formatPrice(stored.order.deliveryFee, locale)}</dd>
              </div>
              <div className="flex justify-between font-medium">
                <dt>{t('checkout', 'total')}</dt>
                <dd className="tabular-nums">{formatPrice(stored.order.total, locale)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">{t('checkout', 'codText')}</p>
          </section>
        </div>
      )}

      <div className="mt-10 text-center">
        <ButtonLink to={paths.shop(locale)} variant="secondary">
          {t('order', 'continueShopping')}
        </ButtonLink>
      </div>
    </Container>
  );
}

import { useParams } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { loadLastOrder } from '@/features/checkout/last-order';
import { OrderDocumentDownload } from '@/features/checkout/OrderDocumentDownload';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';

export function OrderConfirmationPage() {
  const { orderNumber = '' } = useParams();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('order', 'title'));
  const stored = loadLastOrder(orderNumber);

  return (
    <Container className="pt-page">
      <div className="mx-auto max-w-2xl text-center">
        <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden="true" />
        <h1 className="mt-5 font-display text-display-2 text-forest">{t('order', 'title')}</h1>
        <p className="mt-6 text-sm text-muted">{t('order', 'reference')}</p>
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
            <OrderDocumentDownload stored={stored} />
          </>
        ) : (
          <>
            <p className="mt-6 text-charcoal">{t('order', 'notFound')}</p>
            <p className="mt-2 text-sm text-muted">{t('order', 'notFoundHint')}</p>
          </>
        )}
      </div>

      {stored && (
        <div className="mx-auto mt-12 grid max-w-3xl gap-10 border border-line bg-white p-6 sm:grid-cols-2 sm:p-8">
          <section>
            <h2 className="text-sm font-semibold text-forest">{t('order', 'deliveryTo')}</h2>
            <address className="mt-3 text-sm not-italic">
              <p className="font-medium">{stored.order.customerName}</p>
              <p>
                <bdi dir="ltr">{stored.order.customerPhone}</bdi>
              </p>
              <p>
                {pick(stored, 'wilayaName', locale)} —{' '}
                {pick(stored, 'communeName', locale) || stored.order.commune}
              </p>
              {/* The address is optional for home delivery; a stop-desk parcel is collected (D-051). */}
              {(stored.order.address || stored.order.deliveryType === 'STOP_DESK') && (
                <p className="whitespace-pre-line text-muted">
                  {stored.order.address ?? t('checkout', 'stopDeskPickup')}
                </p>
              )}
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
            <h2 className="text-sm font-semibold text-forest">{t('order', 'items')}</h2>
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

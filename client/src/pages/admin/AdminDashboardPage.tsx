import { Link, useLoaderData, useSearchParams } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type {
  DashboardSummary,
  OrderSource,
  OrderStatus,
  RevenueBreakdown,
  RevenueFigures,
} from '@/types/admin';
import { MetricCard } from '@/components/admin/MetricCard';
import { StatusBadge } from '@/components/admin/StatusBadge';

const STATUSES: OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

const CHANNELS: OrderSource[] = ['WEBSITE', 'BOUTIQUE'];
type Channel = OrderSource | 'ALL';

function forChannel(breakdown: RevenueBreakdown, channel: Channel): RevenueFigures {
  return channel === 'ALL' ? breakdown : breakdown.byChannel[channel];
}

export function AdminDashboardPage() {
  const data = useLoaderData() as DashboardSummary;
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminDashboard', 'title'));
  // The channel lives in the URL so a filtered view can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const raw = params.get('channel');
  const channel: Channel = raw === 'WEBSITE' || raw === 'BOUTIQUE' ? raw : 'ALL';
  const selectChannel = (next: Channel) =>
    setParams(next === 'ALL' ? {} : { channel: next }, { replace: true, preventScrollReset: true });

  const revenueCards = [
    { key: 'revenueToday', figures: forChannel(data.revenue.today, channel) },
    { key: 'revenue30', figures: forChannel(data.revenue.last30Days, channel) },
    { key: 'revenueAll', figures: forChannel(data.revenue.allTime, channel) },
  ] as const;
  const till = data.revenue.today.byChannel.BOUTIQUE;

  return (
    <div className="space-y-10">
      <h1 className="font-display text-display-3 text-forest">{t('adminDashboard', 'title')}</h1>

      <section aria-labelledby="by-status">
        <h2 id="by-status" className="mb-3 text-sm font-semibold text-forest">
          {t('adminDashboard', 'ordersByStatus')}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STATUSES.map((s) => (
            <Link
              key={s}
              to={`${adminPaths.orders(locale)}?status=${s}`}
              className="border border-line bg-white p-4 hover:border-forest"
            >
              <StatusBadge status={s} />
              <p className="mt-2 font-display text-3xl text-forest tabular-nums">
                {data.ordersByStatus[s]}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="revenue" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="revenue" className="text-sm font-semibold text-forest">
            {t('adminDashboard', 'byChannel')}
          </h2>
          <div
            role="group"
            aria-label={t('adminDashboard', 'channel')}
            className="inline-flex border border-line bg-white"
          >
            {(['ALL', ...CHANNELS] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={channel === c}
                onClick={() => selectChannel(c)}
                className={`min-h-11 px-4 text-sm transition-colors ${
                  channel === c ? 'bg-forest text-ivory' : 'text-charcoal hover:bg-ivory'
                }`}
              >
                {c === 'ALL' ? t('adminDashboard', 'channelAll') : t('source', c)}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {revenueCards.map(({ key, figures }) => (
            <MetricCard
              key={key}
              label={t('adminDashboard', key)}
              value={formatPrice(figures.revenue, locale)}
              hint={`${t('adminDashboard', 'deliveredOrders', { count: figures.deliveredOrders })} · ${t('adminDashboard', 'collected')} : ${formatPrice(figures.collected, locale)}`}
            />
          ))}
        </div>
        <p className="text-xs text-muted">{t('adminDashboard', 'revenueHint')}</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <MetricCard
            label={t('adminDashboard', 'cashCheck')}
            value={formatPrice(till.collected, locale)}
            hint={t('adminDashboard', 'cashCheckHint')}
          >
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
              {(['CASH', 'CARD'] as const).map((method) => (
                <div key={method}>
                  <dt className="text-muted">{t('paymentMethod', method)}</dt>
                  <dd className="mt-1 font-medium text-forest tabular-nums">
                    {formatPrice(till.byPayment[method].collected, locale)}
                  </dd>
                  <dd className="text-xs text-muted">
                    {t('adminDashboard', 'salesCount', {
                      count: till.byPayment[method].deliveredOrders,
                    })}
                  </dd>
                </div>
              ))}
            </dl>
          </MetricCard>
        </div>
        <MetricCard
          label={t('adminDashboard', 'newOrders7d')}
          value={data.newOrders7d.WEBSITE + data.newOrders7d.BOUTIQUE}
          hint={CHANNELS.map((c) => `${t('source', c)} : ${data.newOrders7d[c]}`).join(' · ')}
        />
        <MetricCard
          label={t('adminDashboard', 'products')}
          value={data.products.published}
          hint={`${t('adminDashboard', 'published')}: ${data.products.published} · ${t('adminDashboard', 'unpublished')}: ${data.products.unpublished}`}
        />
      </section>

      <div className="grid gap-10 lg:grid-cols-5">
        <section className="lg:col-span-3" aria-labelledby="recent">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="recent" className="text-sm font-semibold text-forest">
              {t('adminDashboard', 'recentOrders')}
            </h2>
            <Link to={adminPaths.orders(locale)} className="text-sm underline underline-offset-4">
              {t('adminDashboard', 'viewAll')}
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="text-sm text-muted">{t('adminDashboard', 'noOrders')}</p>
          ) : (
            <ul className="divide-y divide-line border border-line bg-white">
              {data.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link
                    to={adminPaths.order(locale, o.id)}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-ivory"
                  >
                    <span className="font-medium" dir="ltr">
                      {o.orderNumber}
                    </span>
                    <span className="min-w-0 flex-1 truncate ps-3">
                      {o.customerName ?? t('source', o.source)}
                    </span>
                    <StatusBadge status={o.status} />
                    <span className="tabular-nums">{formatPrice(o.total, locale)}</span>
                    <span className="w-full text-xs text-muted sm:w-auto">
                      {formatDateTime(o.createdAt, locale)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2" aria-labelledby="low-stock">
          <h2 id="low-stock" className="mb-3 text-sm font-semibold text-forest">
            {t('adminDashboard', 'lowStock', { threshold: data.lowStock.threshold })}
          </h2>
          {data.lowStock.variants.length === 0 ? (
            <p className="text-sm text-muted">{t('adminDashboard', 'noLowStock')}</p>
          ) : (
            <ul className="divide-y divide-line border border-line bg-white text-sm">
              {data.lowStock.variants.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate">{pick(v.product, 'name', locale)}</span>
                    <span className="block text-xs text-muted">
                      {pick(v, 'name', locale)} · <span dir="ltr">{v.sku}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-warning tabular-nums">
                    {t('adminDashboard', 'stockLeft', { count: v.stockQuantity })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

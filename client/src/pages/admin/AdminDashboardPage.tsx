import { Link, useLoaderData } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { DashboardSummary, OrderStatus } from '@/types/admin';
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

export function AdminDashboardPage() {
  const data = useLoaderData() as DashboardSummary;
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminDashboard', 'title'));

  return (
    <div className="space-y-10">
      <h1 className="font-display text-3xl text-forest sm:text-4xl">
        {t('adminDashboard', 'title')}
      </h1>

      <section aria-labelledby="by-status">
        <h2
          id="by-status"
          className="mb-3 text-xs font-medium tracking-widest text-muted uppercase"
        >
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

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label={t('adminDashboard', 'revenue30')}
          value={formatPrice(data.revenue.last30Days.revenue, locale)}
          hint={t('adminDashboard', 'deliveredOrders', {
            count: data.revenue.last30Days.deliveredOrders,
          })}
        />
        <MetricCard
          label={t('adminDashboard', 'revenueAll')}
          value={formatPrice(data.revenue.allTime.revenue, locale)}
          hint={t('adminDashboard', 'deliveredOrders', {
            count: data.revenue.allTime.deliveredOrders,
          })}
        />
        <MetricCard
          label={t('adminDashboard', 'newOrders7d')}
          value={data.newOrders7d.WEBSITE + data.newOrders7d.WHATSAPP}
          hint={`${t('source', 'WEBSITE')}: ${data.newOrders7d.WEBSITE} · ${t('source', 'WHATSAPP')}: ${data.newOrders7d.WHATSAPP}`}
        />
        <MetricCard
          label={t('adminDashboard', 'products')}
          value={data.products.published}
          hint={`${t('adminDashboard', 'published')}: ${data.products.published} · ${t('adminDashboard', 'unpublished')}: ${data.products.unpublished}`}
        />
      </section>
      <p className="-mt-6 text-xs text-muted">
        {t('adminDashboard', 'revenueHint')} {t('adminDashboard', 'collected')}:{' '}
        {formatPrice(data.revenue.allTime.collected, locale)}.
      </p>

      <div className="grid gap-10 lg:grid-cols-5">
        <section className="lg:col-span-3" aria-labelledby="recent">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="recent" className="text-xs font-medium tracking-widest text-muted uppercase">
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
                    <span className="min-w-0 flex-1 truncate ps-3">{o.customerName}</span>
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
          <h2
            id="low-stock"
            className="mb-3 text-xs font-medium tracking-widest text-muted uppercase"
          >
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

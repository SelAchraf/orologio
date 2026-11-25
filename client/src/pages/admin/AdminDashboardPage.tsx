import { useEffect } from 'react';
import { Link, useLoaderData, useRevalidator, useSearchParams } from 'react-router';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ClipboardCheck,
  PackageOpen,
  PackageX,
  Plus,
  RefreshCw,
  ScanBarcode,
  SlidersHorizontal,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatNumber, formatPrice } from '@/lib/format';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type {
  DashboardSummary,
  OrderSource,
  RevenueBreakdown,
  RevenueFigures,
} from '@/types/admin';
import { MetricCard } from '@/components/admin/MetricCard';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { percentChange, waitingTime, type Channel } from '@/features/admin/dashboard/dashboard';
import { SalesChart } from '@/features/admin/dashboard/SalesChart';
import { cdnImage } from '@/lib/image';

const CHANNELS: OrderSource[] = ['WEBSITE', 'BOUTIQUE'];
/** The dashboard refreshes itself this often while the tab is visible. */
const REFRESH_MS = 60_000;

function forChannel(breakdown: RevenueBreakdown, channel: Channel): RevenueFigures {
  return channel === 'ALL' ? breakdown : breakdown.byChannel[channel];
}

const sectionTitle = 'text-sm font-semibold text-forest';
const actionLink =
  'inline-flex min-h-11 items-center gap-2 border px-4 text-sm font-medium transition-colors duration-200';

/** Reloads the dashboard every minute while visible, and at once when the tab comes back. */
function useAutoRefresh() {
  const revalidator = useRevalidator();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && revalidator.state === 'idle') {
        void revalidator.revalidate();
      }
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [revalidator]);
  return revalidator;
}

/** One step of the order work queue: a count that links to the matching list. */
function QueueCard({
  to,
  icon: Icon,
  label,
  count,
  hint,
  warning,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  count: number;
  hint?: string;
  warning?: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const busy = count > 0;
  return (
    <Link
      to={to}
      className={`group flex flex-col border bg-white p-4 transition-colors duration-200 hover:border-forest ${
        busy ? 'border-t-2 border-line border-t-forest' : 'border-line'
      }`}
    >
      <span className="flex items-center gap-2 text-sm font-medium text-charcoal">
        <Icon className="size-4 shrink-0 text-forest" aria-hidden="true" />
        {label}
      </span>
      <span
        className={`mt-3 font-display text-3xl tabular-nums ${busy ? 'text-forest' : 'text-muted'}`}
      >
        {formatNumber(count, locale)}
      </span>
      {busy ? (
        hint && <span className="mt-1 text-xs text-muted">{hint}</span>
      ) : (
        <span className="mt-1 inline-flex items-center gap-1 text-xs text-success">
          <Check className="size-3.5" aria-hidden="true" />
          {t('adminDashboard', 'queueClear')}
        </span>
      )}
      {warning && (
        <span className="mt-2 inline-flex items-start gap-1.5 text-xs font-medium text-warning">
          <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {warning}
        </span>
      )}
    </Link>
  );
}

/** "+12 %" / "−8 %" against the previous 30 days, with an arrow and words, never color alone. */
function Trend({ change }: { change: number | null }) {
  const t = useT();
  if (change === null) {
    return <p className="text-xs text-muted">{t('adminDashboard', 'trendNoBase')}</p>;
  }
  const up = change >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`flex flex-wrap items-center gap-x-1 text-xs font-medium ${up ? 'text-success' : 'text-danger'}`}
    >
      <Icon className="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
      <span dir="ltr">
        {up ? '+' : '−'}
        {Math.abs(change)} %
      </span>
      <span className="font-normal text-muted">{t('adminDashboard', 'vsPrevious')}</span>
    </span>
  );
}

export function AdminDashboardPage() {
  const data = useLoaderData() as DashboardSummary;
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminDashboard', 'title'));
  const revalidator = useAutoRefresh();
  // The channel lives in the URL so a filtered view can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const raw = params.get('channel');
  const channel: Channel = raw === 'WEBSITE' || raw === 'BOUTIQUE' ? raw : 'ALL';
  const selectChannel = (next: Channel) =>
    setParams(next === 'ALL' ? {} : { channel: next }, { replace: true, preventScrollReset: true });

  const orders = adminPaths.orders(locale);
  const { queue, website30d } = data;
  const waited = waitingTime(queue.oldestPendingAt);
  const pendingHint = waited
    ? t('adminDashboard', `oldest_${waited.unit}`, { count: waited.count })
    : undefined;
  const pendingWarnings = [
    queue.stalePending > 0 &&
      t('adminDashboard', 'stalePending', {
        count: queue.stalePending,
        hours: queue.staleAfterHours,
      }),
    queue.pendingShortStock > 0 &&
      t('adminDashboard', 'pendingShortStock', { count: queue.pendingShortStock }),
  ].filter(Boolean) as string[];

  const month = forChannel(data.revenue.last30Days, channel);
  const previous = forChannel(data.revenue.previous30Days, channel);
  const till = data.revenue.today.byChannel.BOUTIQUE;
  const updated = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : 'fr-DZ', {
    timeStyle: 'short',
    numberingSystem: 'latn',
  }).format(new Date(data.generatedAt));
  const refreshing = revalidator.state === 'loading';

  return (
    <div className="space-y-10">
      <header className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-display-3 text-forest">
              {t('adminDashboard', 'title')}
            </h1>
            <p className="mt-1 text-sm text-muted" aria-live="polite">
              {t('adminDashboard', 'updatedAt', { time: updated })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void revalidator.revalidate()}
            disabled={refreshing}
            className={`${actionLink} border-line bg-white text-forest hover:border-forest disabled:opacity-60`}
          >
            <RefreshCw
              className={`size-4 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
              aria-hidden="true"
            />
            {t('adminDashboard', 'refresh')}
          </button>
        </div>

        {/* The everyday shortcuts, first on the page. */}
        <nav aria-label={t('adminDashboard', 'quickActions')} className="flex flex-wrap gap-2">
          <Link
            to={adminPaths.boutique(locale)}
            className={`${actionLink} border-forest bg-forest text-ivory hover:bg-forest-deep`}
          >
            <ScanBarcode className="size-4" aria-hidden="true" />
            {t('adminDashboard', 'actionSale')}
          </Link>
          <Link
            to={`${orders}?status=PENDING`}
            className={`${actionLink} border-line bg-white text-forest hover:border-forest`}
          >
            <ClipboardCheck className="size-4" aria-hidden="true" />
            {t('adminDashboard', 'actionPending')}
          </Link>
          <Link
            to={adminPaths.newProduct(locale)}
            className={`${actionLink} border-line bg-white text-forest hover:border-forest`}
          >
            <Plus className="size-4" aria-hidden="true" />
            {t('adminDashboard', 'actionProduct')}
          </Link>
          <Link
            to={`${adminPaths.inventory(locale)}?adjust=1`}
            className={`${actionLink} border-line bg-white text-forest hover:border-forest`}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {t('adminDashboard', 'actionStock')}
          </Link>
        </nav>
      </header>

      {/* What needs doing now, in the order the work is done. */}
      <section aria-labelledby="queue" className="space-y-3">
        <h2 id="queue" className={sectionTitle}>
          {t('adminDashboard', 'queueTitle')}
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <QueueCard
            to={`${orders}?status=PENDING`}
            icon={ClipboardCheck}
            label={t('adminDashboard', 'queuePending')}
            count={data.ordersByStatus.PENDING}
            hint={pendingHint}
            warning={pendingWarnings.join(' · ') || undefined}
          />
          <QueueCard
            to={`${orders}?status=CONFIRMED`}
            icon={PackageOpen}
            label={t('adminDashboard', 'queueConfirmed')}
            count={data.ordersByStatus.CONFIRMED}
            hint={t('adminDashboard', 'queueConfirmedHint')}
          />
          <QueueCard
            to={`${orders}?status=PROCESSING`}
            icon={Truck}
            label={t('adminDashboard', 'queueProcessing')}
            count={data.ordersByStatus.PROCESSING}
            hint={t('adminDashboard', 'queueProcessingHint')}
          />
          <QueueCard
            to={`${orders}?status=SHIPPED`}
            icon={Truck}
            label={t('adminDashboard', 'queueShipped')}
            count={data.ordersByStatus.SHIPPED}
            hint={t('adminDashboard', 'codToCollect', {
              amount: formatPrice(queue.codToCollect, locale),
            })}
          />
          <QueueCard
            to={adminPaths.inventory(locale)}
            icon={PackageX}
            label={t('adminDashboard', 'queueOutOfStock')}
            count={queue.outOfStock}
            hint={t('adminDashboard', 'queueOutOfStockHint')}
          />
        </div>
        <p className="text-xs text-muted">
          {t('adminDashboard', 'closedOrders', {
            delivered: formatNumber(data.ordersByStatus.DELIVERED, locale),
            cancelled: formatNumber(data.ordersByStatus.CANCELLED, locale),
          })}{' '}
          <Link to={orders} className="underline underline-offset-4 hover:text-forest">
            {t('adminDashboard', 'viewAll')}
          </Link>
        </p>
      </section>

      <section aria-labelledby="revenue" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="revenue" className={sectionTitle}>
            {t('adminDashboard', 'salesTitle')}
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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(() => {
            const today = forChannel(data.revenue.today, channel);
            const all = forChannel(data.revenue.allTime, channel);
            return (
              <>
                <MetricCard
                  label={t('adminDashboard', 'revenueToday')}
                  value={formatPrice(today.revenue, locale)}
                  hint={`${t('adminDashboard', 'deliveredOrders', { count: today.deliveredOrders })} · ${t('adminDashboard', 'collected')} : ${formatPrice(today.collected, locale)}`}
                />
                <MetricCard
                  label={t('adminDashboard', 'revenue30')}
                  value={formatPrice(month.revenue, locale)}
                  hint={`${t('adminDashboard', 'deliveredOrders', { count: month.deliveredOrders })} · ${t('adminDashboard', 'collected')} : ${formatPrice(month.collected, locale)}`}
                >
                  <div className="mt-2">
                    <Trend change={percentChange(month.revenue, previous.revenue)} />
                  </div>
                </MetricCard>
                <MetricCard
                  label={t('adminDashboard', 'averageOrder')}
                  value={formatPrice(month.averageOrder, locale)}
                  hint={t('adminDashboard', 'averageOrderHint')}
                >
                  <div className="mt-2">
                    <Trend change={percentChange(month.averageOrder, previous.averageOrder)} />
                  </div>
                </MetricCard>
                <MetricCard
                  label={t('adminDashboard', 'revenueAll')}
                  value={formatPrice(all.revenue, locale)}
                  hint={`${t('adminDashboard', 'deliveredOrders', { count: all.deliveredOrders })} · ${t('adminDashboard', 'collected')} : ${formatPrice(all.collected, locale)}`}
                />
              </>
            );
          })()}
        </div>
        <SalesChart days={data.trend} channel={channel} />
        <p className="text-xs text-muted">{t('adminDashboard', 'revenueHint')}</p>
      </section>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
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

        <MetricCard
          label={t('adminDashboard', 'deliveryRate')}
          value={website30d.deliveryRate === null ? '—' : `${website30d.deliveryRate} %`}
          hint={t('adminDashboard', 'deliveryRateHint')}
        >
          <dl className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-3 text-sm">
            {(
              [
                ['created', website30d.created],
                ['delivered', website30d.delivered],
                ['cancelled', website30d.cancelled],
                ['open', website30d.open],
              ] as const
            ).map(([key, value]) => (
              <div key={key}>
                <dt className="text-xs text-muted">{t('adminDashboard', `web_${key}`)}</dt>
                <dd className="mt-1 font-medium text-forest tabular-nums">
                  {formatNumber(value, locale)}
                </dd>
              </div>
            ))}
          </dl>
        </MetricCard>

        <MetricCard
          label={t('adminDashboard', 'newOrders7d')}
          value={formatNumber(data.newOrders7d.WEBSITE + data.newOrders7d.BOUTIQUE, locale)}
          hint={CHANNELS.map((c) => `${t('source', c)} : ${data.newOrders7d[c]}`).join(' · ')}
        >
          <p className="mt-4 border-t border-line pt-3 text-sm">
            <Link
              to={adminPaths.products(locale)}
              className="underline-offset-4 hover:text-forest hover:underline"
            >
              {t('adminDashboard', 'catalogLine', {
                published: data.products.published,
                unpublished: data.products.unpublished,
              })}
            </Link>
          </p>
        </MetricCard>
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="top-products">
          <h2 id="top-products" className={`mb-3 ${sectionTitle}`}>
            {t('adminDashboard', 'topProducts')}
          </h2>
          {data.topProducts30d.length === 0 ? (
            <p className="border border-dashed border-line bg-white px-4 py-6 text-sm text-muted">
              {t('adminDashboard', 'noTopProducts')}
            </p>
          ) : (
            <ol className="divide-y divide-line border border-line bg-white text-sm">
              {data.topProducts30d.map((p, i) => (
                <li key={p.id}>
                  <Link
                    to={adminPaths.product(locale, p.id)}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-ivory"
                  >
                    <span className="w-4 shrink-0 text-xs text-muted tabular-nums">{i + 1}</span>
                    <span className="size-10 shrink-0 overflow-hidden bg-ivory">
                      {p.imageUrl && (
                        <img
                          src={cdnImage(p.imageUrl, 160)}
                          alt=""
                          className="size-full object-cover"
                          loading="lazy"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{pick(p, 'name', locale)}</span>
                    <span className="shrink-0 text-end">
                      <span className="block font-medium text-forest tabular-nums">
                        {t('adminDashboard', 'unitsSold', { count: p.quantity })}
                      </span>
                      <span className="block text-xs text-muted tabular-nums">
                        {formatPrice(p.revenue, locale)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="top-wilayas">
          <h2 id="top-wilayas" className={`mb-3 ${sectionTitle}`}>
            {t('adminDashboard', 'topWilayas')}
          </h2>
          {data.topWilayas30d.length === 0 ? (
            <p className="border border-dashed border-line bg-white px-4 py-6 text-sm text-muted">
              {t('adminDashboard', 'noTopWilayas')}
            </p>
          ) : (
            <ol className="divide-y divide-line border border-line bg-white text-sm">
              {data.topWilayas30d.map((w) => {
                const share = data.topWilayas30d[0].orders
                  ? (w.orders / data.topWilayas30d[0].orders) * 100
                  : 0;
                return (
                  <li key={w.wilayaCode} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-baseline gap-2">
                        <span className="shrink-0 text-xs text-muted tabular-nums">
                          {String(w.wilayaCode).padStart(2, '0')}
                        </span>
                        <span className="truncate">{w.wilayaName}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <span className="font-medium text-forest">
                          {t('adminDashboard', 'ordersCount', { count: w.orders })}
                        </span>
                        <span className="ms-2 text-xs text-muted">
                          {formatPrice(w.total, locale)}
                        </span>
                      </span>
                    </div>
                    <span className="mt-2 block h-1 bg-ivory" aria-hidden="true">
                      <span className="block h-full bg-forest" style={{ width: `${share}%` }} />
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      <div className="grid gap-10 lg:grid-cols-5">
        <section className="lg:col-span-3" aria-labelledby="recent">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="recent" className={sectionTitle}>
              {t('adminDashboard', 'recentOrders')}
            </h2>
            <Link to={orders} className="text-sm underline underline-offset-4">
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
                      {o.wilayaName && <span className="text-muted"> · {o.wilayaName}</span>}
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
          <h2 id="low-stock" className={`mb-3 ${sectionTitle}`}>
            {t('adminDashboard', 'lowStock', { threshold: data.lowStock.threshold })}
          </h2>
          {data.lowStock.variants.length === 0 ? (
            <p className="text-sm text-muted">{t('adminDashboard', 'noLowStock')}</p>
          ) : (
            <ul className="divide-y divide-line border border-line bg-white text-sm">
              {data.lowStock.variants.map((v) => (
                <li key={v.id}>
                  <Link
                    to={`${adminPaths.inventory(locale)}?productId=${encodeURIComponent(v.product.id)}&adjust=1`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-ivory"
                    title={t('adminDashboard', 'restock')}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{pick(v.product, 'name', locale)}</span>
                      <span className="block text-xs text-muted">
                        {pick(v, 'name', locale)} · <span dir="ltr">{v.sku}</span>
                      </span>
                    </span>
                    <span
                      className={`shrink-0 tabular-nums ${v.stockQuantity <= 0 ? 'font-medium text-danger' : 'text-warning'}`}
                    >
                      {v.stockQuantity <= 0
                        ? t('adminDashboard', 'soldOut')
                        : t('adminDashboard', 'stockLeft', { count: v.stockQuantity })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

import { Form, Link, useLoaderData, useSearchParams } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { PageMeta } from '@/types/catalog';
import type { AdminOrderRow, OrderStatus } from '@/types/admin';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Field';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Pagination } from '@/features/catalog/Pagination';

export interface AdminOrdersData {
  orders: AdminOrderRow[];
  meta: PageMeta;
}

const STATUSES: OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

export function AdminOrdersPage() {
  const { orders, meta } = useLoaderData() as AdminOrdersData;
  const [params] = useSearchParams();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminOrders', 'title'));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">{t('adminOrders', 'title')}</h1>
        <ButtonLink to={adminPaths.boutique(locale)} variant="secondary">
          {t('admin', 'navBoutique')}
        </ButtonLink>
      </div>

      <Form
        method="get"
        className="grid gap-3 border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="lg:col-span-2">
          <Label htmlFor="search">{t('adminOrders', 'search')}</Label>
          <Input
            id="search"
            name="search"
            defaultValue={params.get('search') ?? ''}
            placeholder={t('adminOrders', 'searchPlaceholder')}
          />
        </div>
        <div>
          <Label htmlFor="status">{t('adminOrders', 'status')}</Label>
          <Select id="status" name="status" defaultValue={params.get('status') ?? ''}>
            <option value="">{t('adminOrders', 'all')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t('status', s)}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="source">{t('adminOrders', 'source')}</Label>
          <Select id="source" name="source" defaultValue={params.get('source') ?? ''}>
            <option value="">{t('adminOrders', 'all')}</option>
            <option value="WEBSITE">{t('source', 'WEBSITE')}</option>
            <option value="BOUTIQUE">{t('source', 'BOUTIQUE')}</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="from">{t('adminOrders', 'from')}</Label>
          <Input id="from" name="from" type="date" defaultValue={params.get('from') ?? ''} />
        </div>
        <div>
          <Label htmlFor="to">{t('adminOrders', 'to')}</Label>
          <Input id="to" name="to" type="date" defaultValue={params.get('to') ?? ''} />
        </div>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-6">
          <Button type="submit" variant="secondary">
            {t('adminOrders', 'apply')}
          </Button>
          <Link
            to={adminPaths.orders(locale)}
            className="px-4 py-3 text-sm underline-offset-4 hover:underline"
          >
            {t('adminOrders', 'reset')}
          </Link>
        </div>
      </Form>

      <p className="text-sm text-muted" aria-live="polite">
        {t('adminOrders', 'results', { count: meta.total })}
      </p>

      {orders.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminOrders', 'noOrders')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="text-start text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminOrders', 'number')}</th>
                <th className="px-4 py-3 text-start">{t('adminOrders', 'customer')}</th>
                <th className="px-4 py-3 text-start">{t('adminOrders', 'wilaya')}</th>
                <th className="px-4 py-3 text-start">{t('adminOrders', 'status')}</th>
                <th className="px-4 py-3 text-start">{t('adminOrders', 'source')}</th>
                <th className="px-4 py-3 text-end">{t('adminOrders', 'total')}</th>
                <th className="px-4 py-3 text-start">{t('adminOrders', 'date')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-ivory">
                  <td className="px-4 py-3">
                    <Link
                      to={adminPaths.order(locale, o.id)}
                      className="font-medium underline-offset-4 hover:underline"
                      dir="ltr"
                    >
                      {o.orderNumber}
                    </Link>
                    <span className="block text-xs text-muted">
                      {t('adminOrders', 'items', { count: o.itemCount })}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {o.customerName ?? (
                      <span className="text-muted">{t('adminOrder', 'anonymous')}</span>
                    )}
                    {o.customerPhone && (
                      <span className="block text-xs text-muted">
                        <bdi dir="ltr">{o.customerPhone}</bdi>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {o.wilayaName ?? t('admin', 'none')}
                    <span className="block text-xs text-muted">
                      {t('deliveryType', o.deliveryType)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="px-4 py-3">
                    {t('source', o.source)}
                    <span className="block text-xs text-muted">
                      {t('paymentMethod', o.paymentMethod)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">
                    {formatPrice(o.total, locale)}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {formatDateTime(o.createdAt, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={meta} />
    </div>
  );
}

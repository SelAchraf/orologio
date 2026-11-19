import { useState, type FormEvent } from 'react';
import { Link, useLoaderData, useRevalidator } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { changeOrderStatus, updateOrderNote } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminOrder, OrderStatus } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Field';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Notice } from '@/components/admin/Notice';

export interface AdminOrderData {
  order: AdminOrder;
}

export function AdminOrderDetailPage() {
  const { order } = useLoaderData() as AdminOrderData;
  const { locale } = useLocale();
  const t = useT();
  const revalidator = useRevalidator();
  usePageMeta(t('adminOrder', 'title', { number: order.orderNumber }));

  const [target, setTarget] = useState<OrderStatus | ''>(order.allowedTransitions[0] ?? '');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [noteMsg, setNoteMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitStatus(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!target) return;
    const note = String(new FormData(e.currentTarget).get('note') ?? '').trim();
    setBusy(true);
    setStatusMsg(null);
    try {
      await changeOrderStatus(order.id, target, note || undefined);
      setStatusMsg({ kind: 'success', text: t('admin', 'saved') });
      await revalidator.revalidate();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK') {
        const skus = (err.details as { sku: string }[] | undefined)?.map((d) => d.sku) ?? [];
        setStatusMsg({
          kind: 'error',
          text: t('adminOrder', 'insufficientStock', { skus: skus.join(', ') }),
        });
      } else {
        setStatusMsg({ kind: 'error', text: t('adminOrder', 'statusError') });
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get('internalNote') ?? '').trim();
    setNoteMsg(null);
    try {
      await updateOrderNote(order.id, note || null);
      setNoteMsg({ kind: 'success', text: t('admin', 'saved') });
      await revalidator.revalidate();
    } catch {
      setNoteMsg({ kind: 'error', text: t('admin', 'saveError') });
    }
  }

  const cancelling = target === 'CANCELLED';
  const inStore = order.deliveryType === 'IN_STORE';
  const hasDiscount = Number(order.discount) > 0;

  return (
    <div className="space-y-8">
      <Link
        to={adminPaths.orders(locale)}
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-forest"
      >
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        {t('admin', 'navOrders')}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-display-3 text-forest" dir="ltr">
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {t('source', order.source)} · {formatDateTime(order.createdAt, locale)}
            {order.createdBy &&
              ` · ${t('adminOrder', 'createdBy', { name: order.createdBy.fullName })}`}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <section className="grid gap-6 border border-line bg-white p-5 sm:grid-cols-2">
            <div>
              <h2 className="text-sm font-semibold text-forest">{t('adminOrder', 'customer')}</h2>
              <p className="mt-2 font-medium">
                {order.customerName ?? (
                  <span className="font-normal text-muted">{t('adminOrder', 'anonymous')}</span>
                )}
              </p>
              {order.customerPhone && (
                <p dir="ltr" className="text-start">
                  <a
                    href={`tel:${order.customerPhone}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {order.customerPhone}
                  </a>
                </p>
              )}
              {order.customerNote && (
                <p className="mt-3 text-sm text-muted">
                  <span className="block text-xs font-medium">
                    {t('adminOrder', 'customerNote')}
                  </span>
                  {order.customerNote}
                </p>
              )}
            </div>
            {inStore ? (
              <div>
                <h2 className="text-sm font-semibold text-forest">{t('adminOrder', 'payment')}</h2>
                <p className="mt-2">{t('paymentMethod', order.paymentMethod)}</p>
                <p className="text-sm text-muted">{t('adminOrder', 'inStore')}</p>
              </div>
            ) : (
              <div>
                <h2 className="text-sm font-semibold text-forest">{t('adminOrder', 'delivery')}</h2>
                <p className="mt-2">
                  {String(order.wilayaCode).padStart(2, '0')} — {order.wilayaName}, {order.commune}
                </p>
                <p className="text-sm whitespace-pre-line text-muted">{order.address}</p>
                <p className="mt-2 text-sm">{t('deliveryType', order.deliveryType)}</p>
                <p className="text-sm text-muted">{t('paymentMethod', order.paymentMethod)}</p>
              </div>
            )}
          </section>

          <section className="overflow-x-auto border border-line bg-white">
            <table className="w-full text-sm">
              <caption className="px-4 pt-4 pb-2 text-start text-sm font-semibold text-forest">
                {t('adminOrder', 'items')}
              </caption>
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th className="px-4 py-2 text-start">{t('adminOrder', 'product')}</th>
                  <th className="px-4 py-2 text-start">{t('adminOrder', 'sku')}</th>
                  <th className="px-4 py-2 text-end">{t('adminOrder', 'unitPrice')}</th>
                  <th className="px-4 py-2 text-end">{t('adminOrder', 'quantity')}</th>
                  <th className="px-4 py-2 text-end">{t('adminOrder', 'lineTotal')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td className="px-4 py-3">
                      {pick(it, 'productName', locale)}
                      <span className="block text-xs text-muted">
                        {pick(it, 'variantName', locale)}
                      </span>
                    </td>
                    <td className="px-4 py-3" dir="ltr">
                      {it.sku}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {formatPrice(it.unitPrice, locale)}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">{it.quantity}</td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {formatPrice(it.lineTotal, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-line">
                <tr>
                  <td colSpan={4} className="px-4 py-2 text-end text-muted">
                    {t('adminOrder', 'subtotal')}
                  </td>
                  <td className="px-4 py-2 text-end tabular-nums">
                    {formatPrice(order.subtotal, locale)}
                  </td>
                </tr>
                {hasDiscount && (
                  <tr>
                    <td colSpan={4} className="px-4 py-2 text-end text-muted">
                      {t('adminOrder', 'discount')}
                    </td>
                    <td className="px-4 py-2 text-end tabular-nums">
                      − {formatPrice(order.discount, locale)}
                    </td>
                  </tr>
                )}
                {!inStore && (
                  <tr>
                    <td colSpan={4} className="px-4 py-2 text-end text-muted">
                      {t('adminOrder', 'deliveryFee')}
                    </td>
                    <td className="px-4 py-2 text-end tabular-nums">
                      {formatPrice(order.deliveryFee, locale)}
                    </td>
                  </tr>
                )}
                <tr className="font-medium">
                  <td colSpan={4} className="px-4 py-3 text-end">
                    {t('adminOrder', 'total')}
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">
                    {formatPrice(order.total, locale)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          <section className="border border-line bg-white p-5">
            <h2 className="text-sm font-semibold text-forest">{t('adminOrder', 'history')}</h2>
            <ol className="mt-3 space-y-3 text-sm">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-xs text-muted">{formatDateTime(h.createdAt, locale)}</span>
                  <StatusBadge status={h.toStatus} />
                  <span className="text-muted">
                    {h.changedBy
                      ? t('adminOrder', 'by', { name: h.changedBy.fullName })
                      : t('adminOrder', 'system')}
                  </span>
                  {h.note && <span className="w-full text-charcoal">{h.note}</span>}
                </li>
              ))}
            </ol>
            {order.stockMovements.length > 0 && (
              <>
                <h3 className="mt-6 text-sm font-semibold text-forest">
                  {t('adminOrder', 'stockMovements')}
                </h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {order.stockMovements.map((m) => (
                    <li key={m.id} className="flex gap-3">
                      <span className="text-xs text-muted">
                        {formatDateTime(m.createdAt, locale)}
                      </span>
                      <span>{t('adminOrder', `movement_${m.type}`)}</span>
                      <span className="tabular-nums" dir="ltr">
                        {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <aside className="space-y-8">
          <form onSubmit={submitStatus} className="border border-line bg-white p-5">
            <h2 className="text-sm font-semibold text-forest">{t('adminOrder', 'changeStatus')}</h2>
            {order.allowedTransitions.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t('adminOrder', 'noTransitions')}</p>
            ) : (
              <div className="mt-3 space-y-3">
                <div>
                  <Label htmlFor="status">{t('adminOrder', 'newStatus')}</Label>
                  <Select
                    id="status"
                    name="status"
                    value={target}
                    onChange={(e) => setTarget(e.target.value as OrderStatus)}
                  >
                    {order.allowedTransitions.map((s) => (
                      <option key={s} value={s}>
                        {t('status', s)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="note">
                    {cancelling
                      ? t('adminOrder', 'cancellationReason')
                      : t('adminOrder', 'statusNote')}
                  </Label>
                  <Input id="note" name="note" required={cancelling} maxLength={500} />
                </div>
                <p className="text-xs text-muted">
                  {target === 'CONFIRMED' && t('adminOrder', 'confirmHint')}
                  {cancelling &&
                    t(
                      'adminOrder',
                      order.source === 'BOUTIQUE' ? 'boutiqueCancelHint' : 'cancelHint',
                    )}
                </p>
                {statusMsg && <Notice kind={statusMsg.kind}>{statusMsg.text}</Notice>}
                <Button
                  type="submit"
                  className="w-full"
                  loading={busy}
                  variant={cancelling ? 'secondary' : 'primary'}
                >
                  {t('adminOrder', 'apply')}
                </Button>
              </div>
            )}
            {order.cancellationReason && (
              <p className="mt-4 text-sm">
                <span className="text-muted">{t('adminOrder', 'reason')}: </span>
                {order.cancellationReason}
              </p>
            )}
          </form>

          <form onSubmit={submitNote} className="border border-line bg-white p-5">
            <Label htmlFor="internalNote">{t('adminOrder', 'internalNote')}</Label>
            <textarea
              id="internalNote"
              name="internalNote"
              rows={4}
              maxLength={1000}
              defaultValue={order.internalNote ?? ''}
              className="w-full border border-line bg-white px-3 py-2.5 text-base focus-visible:border-forest sm:text-sm"
            />
            <p className="mt-1 text-xs text-muted">{t('adminOrder', 'internalNoteHint')}</p>
            {noteMsg && (
              <div className="mt-3">
                <Notice kind={noteMsg.kind}>{noteMsg.text}</Notice>
              </div>
            )}
            <Button type="submit" variant="secondary" className="mt-3 w-full">
              {t('admin', 'save')}
            </Button>
          </form>
        </aside>
      </div>
    </div>
  );
}

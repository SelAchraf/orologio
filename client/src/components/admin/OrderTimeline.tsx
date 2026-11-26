import { Link } from 'react-router';
import { ArrowRight, Boxes, PackageMinus, PackagePlus } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import type {
  AdminOrderItem,
  OrderStatus,
  StatusHistoryEntry,
  StockMovementRow,
} from '@/types/admin';
import { StatusBadge } from './StatusBadge';
import { statusDot } from './statusDot';

type MovementType = StockMovementRow['type'];

/** The status step a stock movement was written with (same transaction on the server). */
const movementStep: Partial<Record<MovementType, (h: StatusHistoryEntry) => boolean>> = {
  ORDER_CONFIRMED: (h) => h.toStatus === 'CONFIRMED',
  ORDER_CANCELLED: (h) => h.toStatus === 'CANCELLED',
  BOUTIQUE_SALE: (h) => h.fromStatus === null,
};

type TimelineEvent =
  | { kind: 'status'; at: string; entry: StatusHistoryEntry; movements: StockMovementRow[] }
  | { kind: 'movement'; at: string; movement: StockMovementRow };

function buildEvents(history: StatusHistoryEntry[], movements: StockMovementRow[]) {
  const steps = history.map((entry) => ({
    kind: 'status' as const,
    at: entry.createdAt,
    entry,
    movements: [] as StockMovementRow[],
  }));
  const events: TimelineEvent[] = [...steps];
  for (const m of movements) {
    const match = movementStep[m.type];
    const step = match && steps.find((s) => match(s.entry));
    if (step) step.movements.push(m);
    else events.push({ kind: 'movement', at: m.createdAt, movement: m });
  }
  return events.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * The stock movements of one timeline step: a header with the direction and the total units, then
 * one row per item with its signed quantity. Admins get a link to the item's stock (sellers cannot
 * open the stock screen).
 */
function MovementCard({
  movements,
  itemByVariant,
  title,
  canOpenStock,
}: {
  movements: StockMovementRow[];
  itemByVariant: Map<string | null, AdminOrderItem>;
  /** Replaces the "stock out / back in" heading (movements not tied to a status step). */
  title?: string;
  canOpenStock: boolean;
}) {
  const { locale } = useLocale();
  const t = useT();
  const net = movements.reduce((sum, m) => sum + m.quantity, 0);
  const units = movements.reduce((sum, m) => sum + Math.abs(m.quantity), 0);
  const out = net < 0;
  const Icon = out ? PackageMinus : PackagePlus;

  return (
    <div
      role="group"
      aria-label={t('adminOrder', 'stockMovements')}
      className="mt-3 border border-line"
    >
      <div className="flex items-center gap-2 border-b border-line bg-ivory px-3 py-2 text-xs">
        <Icon
          className={`size-4 shrink-0 ${out ? 'text-danger' : 'text-success'}`}
          aria-hidden="true"
        />
        <span className="font-medium text-charcoal">
          {title ?? t('adminOrder', out ? 'stockOut' : 'stockIn')}
        </span>
        <span className="ms-auto text-muted">{t('adminOrder', 'units', { count: units })}</span>
      </div>
      <ul className="divide-y divide-line">
        {movements.map((m) => {
          const item = itemByVariant.get(m.variantId);
          const neg = m.quantity < 0;
          return (
            <li key={m.id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                {item ? (
                  <>
                    <p className="truncate text-sm text-charcoal">
                      {pick(item, 'productName', locale)}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {pick(item, 'variantName', locale)} · <span dir="ltr">{item.sku}</span>
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted">{t('adminOrder', 'unknownItem')}</p>
                )}
              </div>
              <span
                dir="ltr"
                className={`min-w-10 shrink-0 rounded-sm px-1.5 py-0.5 text-center text-sm font-medium tabular-nums ${
                  neg ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'
                }`}
              >
                {neg ? `−${-m.quantity}` : `+${m.quantity}`}
              </span>
              {canOpenStock && item?.productId && (
                <Link
                  to={`${adminPaths.inventory(locale)}?productId=${encodeURIComponent(item.productId)}`}
                  title={t('adminOrder', 'openStock')}
                  aria-label={`${t('adminOrder', 'openStock')} — ${item.sku}`}
                  className="-me-1 inline-flex size-8 shrink-0 items-center justify-center text-muted hover:text-forest"
                >
                  <Boxes className="size-4" aria-hidden="true" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface Props {
  history: StatusHistoryEntry[];
  movements: StockMovementRow[];
  items: AdminOrderItem[];
  currentStatus: OrderStatus;
  /** Admins may open the stock screen; sellers may not (D-040). */
  canOpenStock: boolean;
}

/** Status changes as a vertical timeline, each with the stock movements it caused. */
export function OrderTimeline({ history, movements, items, currentStatus, canOpenStock }: Props) {
  const { locale } = useLocale();
  const t = useT();
  const events = buildEvents(history, movements);
  const lastStatusId = [...history].reverse().find((h) => h.toStatus === currentStatus)?.id;
  const itemByVariant = new Map(items.map((it) => [it.variantId, it]));

  return (
    <ol className="mt-5">
      {events.map((ev, i) => {
        const last = i === events.length - 1;
        const dot = ev.kind === 'status' ? statusDot[ev.entry.toStatus] : 'bg-muted';
        const current = ev.kind === 'status' && ev.entry.id === lastStatusId;
        return (
          <li
            key={ev.kind === 'status' ? ev.entry.id : ev.movement.id}
            className="relative flex gap-4"
          >
            {!last && (
              <span
                className="absolute start-[5px] top-4 -bottom-1 w-px bg-line"
                aria-hidden="true"
              />
            )}
            <span
              className={`relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-white ${dot} ${
                current ? 'outline-2 outline-offset-2 outline-forest/30' : ''
              }`}
              aria-hidden="true"
            />
            <div className={`min-w-0 flex-1 ${last ? '' : 'pb-6'}`}>
              {ev.kind === 'status' ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {ev.entry.fromStatus ? (
                      <>
                        <span className="sr-only">
                          {t('adminOrder', 'transition', {
                            from: t('status', ev.entry.fromStatus),
                            to: t('status', ev.entry.toStatus),
                          })}
                        </span>
                        <span className="text-sm text-muted" aria-hidden="true">
                          {t('status', ev.entry.fromStatus)}
                        </span>
                        <ArrowRight
                          className="size-3.5 text-muted rtl:-scale-x-100"
                          aria-hidden="true"
                        />
                        <span aria-hidden="true">
                          <StatusBadge status={ev.entry.toStatus} />
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-sm font-medium text-charcoal">
                          {t('adminOrder', 'created')}
                        </span>
                        <StatusBadge status={ev.entry.toStatus} />
                      </>
                    )}
                    {current && (
                      <span className="text-xs font-medium tracking-wide text-forest uppercase">
                        {t('adminOrder', 'currentStatus')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    <time dateTime={ev.entry.createdAt}>
                      {formatDateTime(ev.entry.createdAt, locale)}
                    </time>
                    {' · '}
                    {ev.entry.changedBy
                      ? t('adminOrder', 'by', { name: ev.entry.changedBy.fullName })
                      : t('adminOrder', 'system')}
                  </p>
                  {ev.entry.note && (
                    <blockquote className="mt-2 border-s-2 border-champagne bg-ivory px-3 py-2 text-sm whitespace-pre-line text-charcoal">
                      {ev.entry.note}
                    </blockquote>
                  )}
                  {ev.movements.length > 0 && (
                    <MovementCard
                      movements={ev.movements}
                      itemByVariant={itemByVariant}
                      canOpenStock={canOpenStock}
                    />
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs text-muted">
                    <time dateTime={ev.movement.createdAt}>
                      {formatDateTime(ev.movement.createdAt, locale)}
                    </time>
                  </p>
                  <MovementCard
                    movements={[ev.movement]}
                    itemByVariant={itemByVariant}
                    title={t('adminOrder', `movement_${ev.movement.type}`)}
                    canOpenStock={canOpenStock}
                  />
                </>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

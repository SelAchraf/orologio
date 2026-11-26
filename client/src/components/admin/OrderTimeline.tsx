import { ArrowRight } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatDateTime } from '@/lib/dates';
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

function MovementLine({
  m,
  item,
  label,
}: {
  m: StockMovementRow;
  item: AdminOrderItem | undefined;
  label?: boolean;
}) {
  const { locale } = useLocale();
  const t = useT();
  const out = m.quantity < 0;
  return (
    <li className="flex items-baseline gap-2">
      <span
        dir="ltr"
        className={`inline-block min-w-9 shrink-0 rounded-sm px-1.5 text-center font-medium tabular-nums ${
          out ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'
        }`}
      >
        {out ? `−${-m.quantity}` : `+${m.quantity}`}
      </span>
      <span className="min-w-0">
        {label && <span className="text-muted">{t('adminOrder', `movement_${m.type}`)} · </span>}
        {item ? (
          <>
            {pick(item, 'productName', locale)}
            <span className="text-muted"> — {pick(item, 'variantName', locale)} · </span>
            <span dir="ltr" className="text-muted">
              {item.sku}
            </span>
          </>
        ) : (
          !label && t('adminOrder', `movement_${m.type}`)
        )}
      </span>
    </li>
  );
}

interface Props {
  history: StatusHistoryEntry[];
  movements: StockMovementRow[];
  items: AdminOrderItem[];
  currentStatus: OrderStatus;
}

/** Status changes as a vertical timeline, each with the stock movements it caused. */
export function OrderTimeline({ history, movements, items, currentStatus }: Props) {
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
                    <div className="mt-2">
                      <p className="text-xs text-muted">{t('adminOrder', 'stockMovements')}</p>
                      <ul className="mt-1 space-y-1 text-sm">
                        {ev.movements.map((m) => (
                          <MovementLine key={m.id} m={m} item={itemByVariant.get(m.variantId)} />
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <ul className="text-sm">
                    <MovementLine
                      m={ev.movement}
                      item={itemByVariant.get(ev.movement.variantId)}
                      label
                    />
                  </ul>
                  <p className="mt-1 text-xs text-muted">
                    <time dateTime={ev.movement.createdAt}>
                      {formatDateTime(ev.movement.createdAt, locale)}
                    </time>
                  </p>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

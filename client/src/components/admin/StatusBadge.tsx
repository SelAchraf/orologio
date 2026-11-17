import { useT } from '@/lib/i18n';
import type { OrderStatus } from '@/types/admin';

const dot: Record<OrderStatus, string> = {
  PENDING: 'bg-warning',
  CONFIRMED: 'bg-forest',
  PROCESSING: 'bg-forest',
  SHIPPED: 'bg-champagne',
  DELIVERED: 'bg-success',
  CANCELLED: 'bg-danger',
};

/** Status label with a colour dot; the text carries the meaning. */
export function StatusBadge({ status }: { status: OrderStatus }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-2.5 py-0.5 text-sm whitespace-nowrap">
      <span className={`size-2 rounded-full ${dot[status]}`} aria-hidden="true" />
      {t('status', status)}
    </span>
  );
}

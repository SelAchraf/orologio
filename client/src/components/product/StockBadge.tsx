import { useT } from '@/lib/i18n';

const LOW_STOCK_THRESHOLD = 3;

/** Communicates availability with text and a dot, never color alone. */
export function StockBadge({ quantity }: { quantity: number }) {
  const t = useT();
  const state = quantity <= 0 ? 'out' : quantity <= LOW_STOCK_THRESHOLD ? 'low' : 'in';
  const label =
    state === 'out'
      ? t('product', 'outOfStock')
      : state === 'low'
        ? t('product', 'lowStock')
        : t('product', 'inStock');
  const color = state === 'out' ? 'bg-danger' : state === 'low' ? 'bg-warning' : 'bg-success';
  return (
    <span className="inline-flex items-center gap-2 text-sm text-charcoal">
      <span className={`size-2 rounded-full ${color}`} aria-hidden="true" />
      {label}
    </span>
  );
}

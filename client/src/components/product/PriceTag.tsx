import { useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';

export function PriceTag({
  amount,
  from = false,
  className = '',
}: {
  amount: string | null;
  from?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const t = useT();
  if (amount === null) return null;
  return (
    <p className={`text-charcoal ${className}`}>
      {from && (
        <span className="me-1 text-xs tracking-wider text-muted uppercase">
          {t('product', 'from')}
        </span>
      )}
      <span className="font-medium tabular-nums">{formatPrice(amount, locale)}</span>
    </p>
  );
}

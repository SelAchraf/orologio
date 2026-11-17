import { Minus, Plus } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { MAX_QUANTITY } from '@/features/cart/cart';

export function QuantityStepper({
  id,
  value,
  onChange,
  max = MAX_QUANTITY,
  label,
}: {
  id: string;
  value: number;
  onChange: (next: number) => void;
  max?: number;
  label: string;
}) {
  const t = useT();
  const clamp = (n: number) => Math.max(1, Math.min(max, n));
  const buttonClass =
    'flex size-11 items-center justify-center text-forest transition-colors hover:bg-line/60 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="inline-flex items-center border border-line bg-white">
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= 1}
        aria-label={t('cart', 'decrease')}
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value) || 1))}
        aria-label={label}
        // The browser's own spin arrows are hidden; the − and + buttons beside the field replace them.
        className="h-11 w-12 [appearance:textfield] border-x border-line bg-white text-center text-base tabular-nums sm:text-sm [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        aria-label={t('cart', 'increase')}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

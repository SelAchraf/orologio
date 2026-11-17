import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import type { Variant } from '@/types/catalog';

export function VariantSelector({
  variants,
  selectedId,
  onSelect,
}: {
  variants: Variant[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  if (variants.length <= 1) return null;
  const groupId = 'variant-group';
  return (
    <fieldset>
      <legend id={groupId} className="mb-2 text-sm font-medium text-charcoal">
        {t('product', 'variant')}
      </legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={groupId}>
        {variants.map((v) => {
          const selected = v.id === selectedId;
          const out = v.stockQuantity <= 0;
          return (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(v.id)}
              className={`min-h-11 border px-4 py-2 text-sm transition-colors duration-200 ${selected ? 'border-forest bg-forest text-ivory' : 'border-line bg-white text-charcoal hover:border-forest'} ${out ? 'line-through opacity-70' : ''}`}
            >
              <span>{pick(v, 'name', locale)}</span>
              <span className="ms-2 tabular-nums opacity-80">{formatPrice(v.price, locale)}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

import { useSearchParams } from 'react-router';
import { X } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import type { AttributeFacet, Brand } from '@/types/catalog';
import { attributeName, valueLabel } from './attribute-labels';
import {
  attributeFiltersFromSearchParams,
  clearAllFilters,
  hasActiveFilters,
  toggleAttributeValue,
} from './query';

interface Chip {
  key: string;
  label: string;
  remove: () => URLSearchParams;
}

/** One removable chip per active filter, plus "Clear all". Hidden when nothing is filtered. */
export function ActiveFilters({ facets, brands }: { facets: AttributeFacet[]; brands: Brand[] }) {
  const [params, setParams] = useSearchParams();
  const { locale } = useLocale();
  const t = useT();
  if (!hasActiveFilters(params)) return null;

  const without =
    (...keys: string[]) =>
    () => {
      const next = new URLSearchParams(params);
      for (const k of [...keys, 'page']) next.delete(k);
      return next;
    };

  const chips: Chip[] = [];
  const q = params.get('q');
  if (q) chips.push({ key: 'q', label: `« ${q} »`, remove: without('q') });
  const brand = params.get('brand');
  if (brand) {
    const name = brands.find((b) => b.slug === brand)?.name ?? brand;
    chips.push({ key: 'brand', label: name, remove: without('brand') });
  }

  const selected = attributeFiltersFromSearchParams(params);
  for (const facet of facets) {
    for (const slug of selected[facet.slug] ?? []) {
      const value = facet.values.find((v) => v.slug === slug);
      if (!value) continue;
      chips.push({
        key: `${facet.slug}:${slug}`,
        label: `${attributeName(facet, locale)} : ${valueLabel(value, locale)}`,
        remove: () => toggleAttributeValue(params, facet.slug, slug),
      });
    }
  }

  const min = params.get('min');
  const max = params.get('max');
  if (min)
    chips.push({ key: 'min', label: t('catalog', 'chipMin', { min }), remove: without('min') });
  if (max)
    chips.push({ key: 'max', label: t('catalog', 'chipMax', { max }), remove: without('max') });
  if (params.get('stock') === '1')
    chips.push({ key: 'stock', label: t('catalog', 'inStockOnly'), remove: without('stock') });

  return (
    <div
      className="mb-6 flex flex-wrap items-center gap-2"
      aria-label={t('catalog', 'activeFilters')}
      role="group"
    >
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => setParams(chip.remove(), { preventScrollReset: true })}
          aria-label={t('catalog', 'removeFilter', { label: chip.label })}
          className="inline-flex min-h-11 items-center gap-2 border border-line bg-white px-3.5 text-sm text-charcoal transition-colors hover:border-forest hover:text-forest"
        >
          {chip.label}
          <X className="size-3.5 shrink-0" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={() => setParams(clearAllFilters(params), { preventScrollReset: true })}
        className="inline-flex min-h-11 items-center px-2 text-sm text-forest underline underline-offset-4 hover:text-forest-deep"
      >
        {t('catalog', 'clearAll')}
      </button>
    </div>
  );
}

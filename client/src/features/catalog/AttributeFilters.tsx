import { useId, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronDown } from 'lucide-react';
import { useLocale } from '@/lib/i18n';
import type { AttributeFacet } from '@/types/catalog';
import { attributeName, valueLabel } from './attribute-labels';
import { attributeFiltersFromSearchParams, toggleAttributeValue } from './query';

/**
 * One collapsible checkbox group per attribute, collapsed until opened. Ticking a value updates the URL at once, which
 * reloads products and counts. Values matching no product are hidden unless already selected.
 */
export function AttributeFilters({ facets }: { facets: AttributeFacet[] }) {
  const [params, setParams] = useSearchParams();
  const selected = attributeFiltersFromSearchParams(params);

  const groups = facets
    .map((facet) => ({
      facet,
      values: facet.values.filter((v) => v.count > 0 || selected[facet.slug]?.includes(v.slug)),
    }))
    .filter((g) => g.values.length > 0);

  if (groups.length === 0) return null;

  return (
    <div className="divide-y divide-line border-y border-line">
      {groups.map(({ facet, values }) => (
        <AttributeGroup
          key={facet.id}
          facet={facet}
          values={values}
          selected={selected[facet.slug] ?? []}
          onToggle={(value) =>
            setParams(toggleAttributeValue(params, facet.slug, value), {
              preventScrollReset: true,
            })
          }
        />
      ))}
    </div>
  );
}

function AttributeGroup({
  facet,
  values,
  selected,
  onToggle,
}: {
  facet: AttributeFacet;
  values: AttributeFacet['values'];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const { locale } = useLocale();
  const id = useId();
  const [open, setOpen] = useState(false);
  const name = attributeName(facet, locale);

  return (
    <fieldset>
      <legend className="contents">
        <button
          type="button"
          className="flex min-h-12 w-full items-center justify-between gap-3 text-start text-sm font-medium text-charcoal transition-colors hover:text-forest"
          aria-expanded={open}
          aria-controls={`${id}-values`}
          onClick={() => setOpen((o) => !o)}
        >
          <span>
            {name}
            {selected.length > 0 && (
              <span className="ms-2 text-xs font-normal text-muted tabular-nums">
                ({selected.length})
              </span>
            )}
          </span>
          <ChevronDown
            className={`size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </legend>
      <ul id={`${id}-values`} hidden={!open} className="pb-3">
        {values.map((v) => {
          const inputId = `${id}-${v.slug}`;
          const checked = selected.includes(v.slug);
          return (
            <li key={v.id}>
              <label
                htmlFor={inputId}
                className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-charcoal hover:text-forest"
              >
                <input
                  id={inputId}
                  type="checkbox"
                  className="size-[1.125rem] shrink-0 accent-forest"
                  checked={checked}
                  onChange={() => onToggle(v.slug)}
                />
                <span className="flex-1">{valueLabel(v, locale)}</span>
                <span className="text-xs text-muted tabular-nums">{v.count}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

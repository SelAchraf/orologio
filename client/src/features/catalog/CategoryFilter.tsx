import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronDown } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Category } from '@/types/catalog';

/**
 * Collection group of the filter sidebar. Categories are pages (/shop/<slug>), so each option is a
 * link; one category at a time. Switching keeps the other filters and the sort, and goes to page 1.
 */
export function CategoryFilter({
  categories,
  current,
}: {
  categories: Category[];
  current: Category | null;
}) {
  const { locale } = useLocale();
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [params] = useSearchParams();
  if (categories.length === 0) return null;

  const next = new URLSearchParams(params);
  next.delete('page');
  const query = next.toString() ? `?${next.toString()}` : '';
  const options = [
    { key: 'all', to: paths.shop(locale), label: t('catalog', 'allProducts'), active: !current },
    ...categories.map((c) => ({
      key: c.id,
      to: paths.category(locale, c.slug),
      label: pick(c, 'name', locale),
      active: current?.id === c.id,
    })),
  ];

  return (
    <nav aria-label={t('catalog', 'category')} className="border-t border-line">
      <button
        type="button"
        className="flex min-h-12 w-full items-center justify-between gap-3 text-start text-sm font-medium text-charcoal transition-colors hover:text-forest"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => setOpen((o) => !o)}
      >
        {t('catalog', 'category')}
        <ChevronDown
          className={`size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <ul id={`${id}-list`} hidden={!open} className="pb-3">
        {options.map((o) => (
          <li key={o.key}>
            <Link
              to={`${o.to}${query}`}
              aria-current={o.active ? 'page' : undefined}
              className={`flex min-h-11 items-center gap-2.5 text-sm transition-colors hover:text-forest ${o.active ? 'font-medium text-forest' : 'text-charcoal'}`}
            >
              <span
                className={`flex size-[1.125rem] shrink-0 items-center justify-center rounded-full border ${o.active ? 'border-forest' : 'border-charcoal/40'}`}
                aria-hidden="true"
              >
                {o.active && <span className="size-2 rounded-full bg-forest" />}
              </span>
              {o.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

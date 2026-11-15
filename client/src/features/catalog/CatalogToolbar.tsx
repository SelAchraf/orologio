import { type FormEvent, useId } from 'react';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useT } from '@/lib/i18n';
import { Input, Select } from '@/components/ui/Field';

export function CatalogToolbar({ total }: { total: number }) {
  const t = useT();
  const id = useId();
  const [params, setParams] = useSearchParams();

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    const next = new URLSearchParams(params);
    if (q) next.set('q', q);
    else next.delete('q');
    next.delete('page');
    setParams(next);
  }

  function onSort(value: string) {
    const next = new URLSearchParams(params);
    next.set('sort', value);
    next.delete('page');
    setParams(next);
  }

  return (
    <div className="flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
      <form role="search" onSubmit={onSearch} className="flex w-full max-w-md items-stretch">
        <label htmlFor={`${id}-q`} className="sr-only">
          {t('catalog', 'search')}
        </label>
        <Input
          id={`${id}-q`}
          name="q"
          type="search"
          placeholder={t('catalog', 'searchPlaceholder')}
          defaultValue={params.get('q') ?? ''}
          className="border-e-0"
        />
        <button
          type="submit"
          className="border border-line bg-white px-3 text-forest hover:bg-ivory"
          aria-label={t('catalog', 'search')}
        >
          <Search className="size-4" aria-hidden="true" />
        </button>
      </form>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <p className="text-sm text-muted" aria-live="polite">
          {t('catalog', total === 1 ? 'results' : 'resultsPlural', { count: total })}
        </p>
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-sort`} className="text-xs tracking-wider text-muted uppercase">
            {t('catalog', 'sort')}
          </label>
          <Select
            id={`${id}-sort`}
            value={params.get('sort') ?? 'newest'}
            onChange={(e) => onSort(e.target.value)}
            className="w-auto"
          >
            <option value="newest">{t('catalog', 'sortNewest')}</option>
            <option value="price_asc">{t('catalog', 'sortPriceAsc')}</option>
            <option value="price_desc">{t('catalog', 'sortPriceDesc')}</option>
            <option value="name_asc">{t('catalog', 'sortNameAsc')}</option>
          </Select>
        </div>
      </div>
    </div>
  );
}

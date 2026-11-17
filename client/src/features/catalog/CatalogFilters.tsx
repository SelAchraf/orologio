import { type FormEvent, useId } from 'react';
import { useSearchParams } from 'react-router';
import { useT } from '@/lib/i18n';
import type { Brand } from '@/types/catalog';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label, Select } from '@/components/ui/Field';
import { hasActiveFilters } from './query';

/** Filters are a plain form submitted to URL search params so they work without JS state. */
export function CatalogFilters({ brands }: { brands: Brand[] }) {
  const t = useT();
  const id = useId();
  const [params, setParams] = useSearchParams();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const next = new URLSearchParams(params);
    const set = (key: string, value: FormDataEntryValue | null) => {
      const v = typeof value === 'string' ? value.trim() : '';
      if (v) next.set(key, v);
      else next.delete(key);
    };
    set('brand', form.get('brand'));
    set('gender', form.get('gender'));
    set('min', form.get('min'));
    set('max', form.get('max'));
    set('stock', form.get('stock') ? '1' : null);
    next.delete('page');
    setParams(next);
  }

  function clear() {
    const next = new URLSearchParams(params);
    for (const k of ['q', 'brand', 'gender', 'min', 'max', 'stock', 'page']) next.delete(k);
    setParams(next);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" aria-label={t('catalog', 'filters')}>
      {brands.length > 0 && (
        <div>
          <Label htmlFor={`${id}-brand`}>{t('catalog', 'brand')}</Label>
          <Select id={`${id}-brand`} name="brand" defaultValue={params.get('brand') ?? ''}>
            <option value="">{t('catalog', 'genderAll')}</option>
            {brands.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div>
        <Label htmlFor={`${id}-gender`}>{t('catalog', 'gender')}</Label>
        <Select id={`${id}-gender`} name="gender" defaultValue={params.get('gender') ?? ''}>
          <option value="">{t('catalog', 'genderAll')}</option>
          <option value="MEN">{t('catalog', 'genderMen')}</option>
          <option value="WOMEN">{t('catalog', 'genderWomen')}</option>
          <option value="UNISEX">{t('catalog', 'genderUnisex')}</option>
        </Select>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-charcoal">
          {t('catalog', 'price')} (DA)
        </legend>
        <div className="grid grid-cols-2 gap-2">
          <Input
            name="min"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            placeholder={t('catalog', 'minPrice')}
            aria-label={t('catalog', 'minPrice')}
            defaultValue={params.get('min') ?? ''}
          />
          <Input
            name="max"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            placeholder={t('catalog', 'maxPrice')}
            aria-label={t('catalog', 'maxPrice')}
            defaultValue={params.get('max') ?? ''}
          />
        </div>
      </fieldset>

      <Checkbox
        id={`${id}-stock`}
        name="stock"
        label={t('catalog', 'inStockOnly')}
        defaultChecked={params.get('stock') === '1'}
      />

      <div className="flex flex-wrap gap-2 border-t border-line pt-6">
        <Button type="submit" variant="secondary">
          {t('catalog', 'apply')}
        </Button>
        {hasActiveFilters(params) && (
          <Button type="button" variant="ghost" onClick={clear}>
            {t('catalog', 'clearFilters')}
          </Button>
        )}
      </div>
    </form>
  );
}

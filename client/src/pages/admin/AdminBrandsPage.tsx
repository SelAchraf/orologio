import type { FormEvent } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { createBrand, deleteBrand, updateBrand } from '@/services/admin';
import type { AdminBrand } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { SLUG_HTML_PATTERN, text } from '@/features/admin/catalog/form';

export interface AdminBrandsData {
  brands: AdminBrand[];
}

/** One brand per row; `brand` is null for the creation row. */
function BrandRow({ brand, onChanged }: { brand: AdminBrand | null; onChanged: () => void }) {
  const t = useT();
  const { msg, busy, run } = useAction();
  const id = brand?.id ?? 'new';

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const slug = text(form, 'slug');
    const base = { name: text(form, 'name'), isActive: form.get('isActive') === 'on' };
    const ok = await run(
      () =>
        brand
          ? updateBrand(brand.id, { ...base, slug })
          : createBrand({ ...base, ...(slug ? { slug } : {}) }),
      {
        success: t('admin', 'saved'),
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'brandConflict'),
      },
    );
    if (ok) {
      if (!brand) formEl.reset();
      onChanged();
    }
  }

  async function remove() {
    if (!brand || !window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteBrand(brand.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'brandDeleteBlocked'),
    });
    if (ok) onChanged();
  }

  return (
    <form
      onSubmit={save}
      className="grid items-end gap-3 border-b border-line py-4 sm:grid-cols-12"
    >
      <div className="sm:col-span-4">
        <Label htmlFor={`brand-${id}-name`}>{t('adminCatalog', 'brandName')}</Label>
        <Input
          id={`brand-${id}-name`}
          name="name"
          defaultValue={brand?.name ?? ''}
          required
          maxLength={120}
        />
      </div>
      <div className="sm:col-span-3">
        <Label htmlFor={`brand-${id}-slug`}>{t('adminCatalog', 'slug')}</Label>
        <Input
          id={`brand-${id}-slug`}
          name="slug"
          dir="ltr"
          defaultValue={brand?.slug ?? ''}
          required={Boolean(brand)}
          maxLength={80}
          pattern={SLUG_HTML_PATTERN}
        />
      </div>
      <div className="pb-2 sm:col-span-2">
        <Checkbox
          id={`brand-${id}-active`}
          name="isActive"
          label={t('adminCatalog', 'active')}
          defaultChecked={brand?.isActive ?? true}
        />
        {brand && (
          <span className="mt-1 block text-xs text-muted">
            {t('adminCatalog', 'productsCount', { count: brand._count.products })}
          </span>
        )}
      </div>
      <div className="flex items-center gap-4 sm:col-span-3 sm:justify-end">
        <Button type="submit" variant="secondary" loading={busy} className="px-4 py-2">
          {brand ? t('admin', 'save') : t('adminCatalog', 'addBrand')}
        </Button>
        {brand && (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="text-sm text-muted hover:text-danger disabled:opacity-50"
          >
            {t('adminCatalog', 'delete')}
          </button>
        )}
      </div>
      {msg && (
        <div className="sm:col-span-12">
          <Notice kind={msg.kind}>{msg.text}</Notice>
        </div>
      )}
    </form>
  );
}

export function AdminBrandsPage() {
  const { brands } = useLoaderData() as AdminBrandsData;
  const revalidator = useRevalidator();
  const t = useT();
  usePageMeta(t('adminCatalog', 'brandsTitle'));
  const onChanged = () => revalidator.revalidate();

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-forest sm:text-4xl">
        {t('adminCatalog', 'brandsTitle')}
      </h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'brandsHint')}</p>

      <section className="border border-line bg-white px-4" aria-labelledby="new-brand">
        <h2
          id="new-brand"
          className="pt-4 text-xs font-medium tracking-widest text-muted uppercase"
        >
          {t('adminCatalog', 'newBrand')}
        </h2>
        <BrandRow brand={null} onChanged={onChanged} />
      </section>

      {brands.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noBrands')}
        </p>
      ) : (
        <div className="border border-line bg-white px-4">
          {brands.map((b) => (
            <BrandRow key={b.id} brand={b} onChanged={onChanged} />
          ))}
        </div>
      )}
    </div>
  );
}

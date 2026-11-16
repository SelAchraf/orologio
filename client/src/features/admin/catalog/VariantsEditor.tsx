import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { addVariant, deleteVariant, updateVariant } from '@/services/admin';
import type { Variant } from '@/types/catalog';
import type { AdminProduct } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '../useAction';
import { readVariant } from './form';
import { VariantFields } from './VariantFields';

const grid = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4';

function VariantRow({
  product,
  variant,
  onChanged,
}: {
  product: AdminProduct;
  variant: Variant;
  onChanged: () => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();
  const errors = {
    error: t('admin', 'saveError'),
    conflict: t('adminCatalog', 'variantConflict'),
  };

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = readVariant(new FormData(e.currentTarget));
    if (!input) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'invalidPrice') });
      return;
    }
    // Stock and the default flag have their own actions.
    const { sku, nameFr, nameAr, price, sortOrder, isActive } = input;
    const ok = await run(
      () =>
        updateVariant(product.id, variant.id, { sku, nameFr, nameAr, price, sortOrder, isActive }),
      { ...errors, success: t('admin', 'saved') },
    );
    if (ok) onChanged();
  }

  async function makeDefault() {
    if (await run(() => updateVariant(product.id, variant.id, { isDefault: true }), errors)) {
      onChanged();
    }
  }

  async function remove() {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    if (await run(() => deleteVariant(product.id, variant.id), errors)) onChanged();
  }

  return (
    <li className="py-5">
      <form onSubmit={save} className={grid}>
        <VariantFields prefix={`v-${variant.id}`} variant={variant} />
        <div className="self-end pb-2 text-sm">
          <span className="text-muted">{t('adminCatalog', 'stock')}: </span>
          <span className="font-medium tabular-nums">{variant.stockQuantity}</span>{' '}
          <Link
            to={`${adminPaths.inventory(locale)}?productId=${encodeURIComponent(product.id)}`}
            className="underline underline-offset-4"
          >
            {t('adminCatalog', 'adjustStock')}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-4">
          <Button type="submit" variant="secondary" loading={busy} className="px-4 py-2">
            {t('admin', 'save')}
          </Button>
          {variant.isDefault ? (
            <span className="border border-line px-2 py-1 text-xs tracking-wider text-muted uppercase">
              {t('adminCatalog', 'default')}
            </span>
          ) : (
            <button
              type="button"
              onClick={makeDefault}
              disabled={busy}
              className="text-sm underline underline-offset-4 disabled:opacity-50"
            >
              {t('adminCatalog', 'setDefault')}
            </button>
          )}
          {product.variants.length > 1 && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="text-sm text-muted hover:text-danger disabled:opacity-50"
            >
              {t('adminCatalog', 'delete')}
            </button>
          )}
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        </div>
      </form>
    </li>
  );
}

function AddVariantForm({ product, onChanged }: { product: AdminProduct; onChanged: () => void }) {
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const input = readVariant(new FormData(form));
    if (!input) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'invalidPrice') });
      return;
    }
    const ok = await run(() => addVariant(product.id, input), {
      success: t('admin', 'saved'),
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'variantConflict'),
    });
    if (ok) {
      form.reset();
      onChanged();
    }
  }

  return (
    <form onSubmit={add} className={`${grid} border-t border-line pt-5`}>
      <h3 className="text-xs font-medium tracking-widest text-muted uppercase sm:col-span-2 lg:col-span-4">
        {t('adminCatalog', 'addVariant')}
      </h3>
      <VariantFields prefix="v-new" withStock />
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-4">
        <Button type="submit" variant="secondary" loading={busy} className="px-4 py-2">
          {t('adminCatalog', 'addVariant')}
        </Button>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </div>
    </form>
  );
}

/** Variants of one product (D-016): edit, set default, add, delete. Stock is changed via inventory. */
export function VariantsEditor({
  product,
  onChanged,
}: {
  product: AdminProduct;
  onChanged: () => void;
}) {
  const t = useT();
  return (
    <section className="border border-line bg-white p-6" aria-labelledby="variants-title">
      <h2 id="variants-title" className="font-display text-2xl text-forest">
        {t('adminCatalog', 'variants')}
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">{t('adminCatalog', 'variantsHint')}</p>
      <ul className="mt-2 divide-y divide-line">
        {product.variants.map((v) => (
          <VariantRow key={v.id} product={product} variant={v} onChanged={onChanged} />
        ))}
      </ul>
      <AddVariantForm product={product} onChanged={onChanged} />
    </section>
  );
}

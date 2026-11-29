import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { adminPaths } from '@/lib/paths';
import { addVariant, deleteVariant, updateVariant } from '@/services/admin';
import type { AdminProduct, AdminVariant } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '../useAction';
import { readVariant } from './form';
import { VariantFields } from './VariantFields';
import { barcodeErrorMessage } from './barcodeMessages';

// Container queries: the card sits in the main column of the product page, whose width varies.
const grid = 'grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4';
const COLUMNS = 5;

/** One version as a table row; "Edit" unfolds its form in a full-width row underneath. */
function VariantRow({
  product,
  variant,
  onChanged,
}: {
  product: AdminProduct;
  variant: AdminVariant;
  onChanged: () => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const prefix = `v-${variant.id}`;
  const formId = `${prefix}-form`;
  const errors = {
    error: t('admin', 'saveError'),
    conflict: t('adminCatalog', 'variantConflict'),
    // A SKU equal to another variant's barcode names that variant (D-043).
    describe: (err: unknown) => barcodeErrorMessage(err, t, locale),
  };

  // Opening moves focus to the first field; closing returns it to the Edit button.
  useEffect(() => {
    if (editing) document.getElementById(`${prefix}-sku`)?.focus();
  }, [editing, prefix]);

  function close() {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }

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
    if (ok) {
      close();
      onChanged();
    }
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
    <>
      <tr className={editing ? 'bg-ivory' : 'hover:bg-ivory'}>
        <td className="px-4 py-3">
          <span className="font-medium">{pick(variant, 'name', locale)}</span>
          <span className="block text-xs whitespace-nowrap text-muted">
            <bdi dir="ltr">{variant.sku}</bdi>
          </span>
          {variant.barcodes.length > 0 && (
            <span
              className="block text-xs whitespace-nowrap text-muted"
              title={variant.barcodes.map((b) => b.code).join(', ')}
            >
              {t('adminCatalog', 'barcodeCount', { count: variant.barcodes.length })}
            </span>
          )}
        </td>
        <td className="px-4 py-3 text-end whitespace-nowrap tabular-nums">
          {formatPrice(variant.price, locale)}
        </td>
        <td className="px-4 py-3 text-end tabular-nums">{variant.stockQuantity}</td>
        <td className="px-4 py-3">
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <span
              className={`size-2 rounded-full ${variant.isActive ? 'bg-success' : 'bg-muted'}`}
              aria-hidden="true"
            />
            {t('adminCatalog', variant.isActive ? 'active' : 'inactive')}
          </span>
          {variant.isDefault ? (
            <span className="block text-xs whitespace-nowrap text-muted">
              {t('adminCatalog', 'default')}
            </span>
          ) : (
            <button
              type="button"
              onClick={makeDefault}
              disabled={busy}
              className="block text-xs whitespace-nowrap text-muted underline underline-offset-4 hover:text-forest disabled:opacity-50"
            >
              {t('adminCatalog', 'setDefault')}
            </button>
          )}
        </td>
        <td className="px-4 py-3">
          <div className="flex justify-end gap-4 whitespace-nowrap">
            <button
              ref={editButton}
              type="button"
              onClick={() => {
                setMsg(null);
                if (editing) close();
                else setEditing(true);
              }}
              aria-expanded={editing}
              aria-controls={formId}
              className="underline underline-offset-4"
            >
              {t('adminCatalog', 'edit')}
            </button>
            {product.variants.length > 1 && (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="text-muted hover:text-danger disabled:opacity-50"
              >
                {t('adminCatalog', 'delete')}
              </button>
            )}
          </div>
        </td>
      </tr>
      {editing && (
        <tr className="bg-ivory">
          <td colSpan={COLUMNS} className="px-4 pt-1 pb-5">
            <form id={formId} onSubmit={save} className={`${grid} border border-line bg-white p-5`}>
              <VariantFields
                prefix={prefix}
                variant={variant}
                live={{ productId: product.id, onChanged }}
              />
              <div className="flex flex-wrap items-center gap-4 @md:col-span-2 @3xl:col-span-4">
                <Button type="submit" loading={busy} className="px-4 py-2">
                  {t('admin', 'save')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="px-4 py-2"
                  onClick={close}
                  disabled={busy}
                >
                  {t('admin', 'cancel')}
                </Button>
                {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
              </div>
            </form>
          </td>
        </tr>
      )}
      {msg && !editing && (
        <tr>
          <td colSpan={COLUMNS} className="px-4 pb-3">
            <Notice kind={msg.kind}>{msg.text}</Notice>
          </td>
        </tr>
      )}
    </>
  );
}

function AddVariantForm({ product, onChanged }: { product: AdminProduct; onChanged: () => void }) {
  const { locale } = useLocale();
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();
  // The form stays folded behind one button until the admin asks for it.
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  // Opening moves focus to the first field; closing returns it to the button.
  useEffect(() => {
    if (open) document.getElementById('v-new-sku')?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => toggle.current?.focus());
  }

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
      describe: (err) => barcodeErrorMessage(err, t, locale),
    });
    if (ok) {
      form.reset();
      close();
      onChanged();
    }
  }

  if (!open) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button
          ref={toggle}
          type="button"
          variant="secondary"
          className="px-4 py-2"
          aria-expanded={false}
          aria-controls="add-variant-form"
          onClick={() => {
            setMsg(null);
            setOpen(true);
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {t('adminCatalog', 'addVariant')}
        </Button>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </div>
    );
  }

  return (
    <form
      id="add-variant-form"
      onSubmit={add}
      className={`${grid} mt-4 border border-line bg-ivory/50 p-5`}
    >
      <h3 className="text-sm font-semibold text-forest @md:col-span-2 @3xl:col-span-4">
        {t('adminCatalog', 'newVariantTitle')}
      </h3>
      <VariantFields prefix="v-new" withStock />
      <div className="flex flex-wrap items-center gap-4 @md:col-span-2 @3xl:col-span-4">
        <Button type="submit" loading={busy} className="px-4 py-2">
          {t('adminCatalog', 'addVariant')}
        </Button>
        <Button type="button" variant="ghost" className="px-4 py-2" onClick={close} disabled={busy}>
          {t('admin', 'cancel')}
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
  const { locale } = useLocale();
  const t = useT();
  return (
    <section
      className="@container border border-line bg-white p-6"
      aria-labelledby="variants-title"
    >
      <h2 id="variants-title" className="font-display text-2xl text-forest">
        {t('adminCatalog', 'variantsTitle')}
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">
        {t('adminCatalog', 'variantsHint')}{' '}
        <Link
          to={`${adminPaths.inventory(locale)}?productId=${encodeURIComponent(product.id)}`}
          className="whitespace-nowrap text-forest underline underline-offset-4"
        >
          {t('adminCatalog', 'adjustStock')}
        </Link>
      </p>
      <div className="mt-5 overflow-x-auto border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="text-xs tracking-wider text-muted uppercase">
            <tr className="border-b border-line">
              <th className="px-4 py-3 text-start">{t('adminCatalog', 'variantColumn')}</th>
              <th className="px-4 py-3 text-end">{t('adminCatalog', 'priceColumn')}</th>
              <th className="px-4 py-3 text-end">{t('adminCatalog', 'stock')}</th>
              <th className="px-4 py-3 text-start">{t('adminCatalog', 'status')}</th>
              <th className="relative px-4 py-3">
                <span className="sr-only">{t('admin', 'actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {product.variants.map((v) => (
              <VariantRow key={v.id} product={product} variant={v} onChanged={onChanged} />
            ))}
          </tbody>
        </table>
      </div>
      <AddVariantForm product={product} onChanged={onChanged} />
    </section>
  );
}

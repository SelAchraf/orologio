import { useRef, useState, type FormEvent } from 'react';
import { useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import {
  createAttribute,
  createAttributeValue,
  deleteAttributeValue,
  updateAttribute,
  updateAttributeValue,
} from '@/services/admin';
import type { AdminAttribute } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label, RequiredLegend } from '@/components/ui/Field';
import { useAction } from '@/features/admin/useAction';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { SLUG_HTML_PATTERN, text } from '@/features/admin/catalog/form';
import { attributeName } from '@/features/catalog/attribute-labels';
import {
  AdminFormActions,
  AdminFormHeader,
  FlashNotice,
  type FlashState,
} from '@/features/admin/AdminFormPage';

export interface AdminAttributeEditData {
  /** null on the "new attribute" route. */
  attribute: AdminAttribute | null;
}

/** One value row in the form; `id` is set for values that already exist. */
interface ValueRow {
  key: string;
  id?: string;
  label: string;
  labelAr: string;
  slug: string;
  products: number;
}

const iconButton =
  'flex size-11 items-center justify-center border border-line bg-white text-forest transition-colors hover:border-forest disabled:cursor-not-allowed disabled:opacity-40';

/** Changes whenever the saved attribute or any of its values changes. */
function savedVersion(attribute: AdminAttribute | null) {
  if (!attribute) return 'new';
  const values = attribute.values.map((v) =>
    [v.id, v.slug, v.label, v.labelAr, v.sortOrder].join(':'),
  );
  return [attribute.id, attribute.updatedAt, ...values].join('|');
}

export function AdminAttributeEditPage() {
  const { attribute } = useLoaderData() as AdminAttributeEditData;
  const { locale } = useLocale();
  const t = useT();
  // Owned here so the result message survives the form being rebuilt from fresh data.
  const action = useAction();
  const title = attribute ? attributeName(attribute, locale) : t('adminCatalog', 'newAttribute');
  usePageMeta(title);

  return (
    <div className="flex flex-1 flex-col space-y-6">
      <AdminFormHeader
        backTo={adminPaths.attributes(locale)}
        backLabel={t('adminCatalog', 'backToAttributes')}
        title={title}
      />
      <FlashNotice />
      {/* After a partly failed save the data is reloaded; if it changed, the form starts again from
          what is saved, so a retry never deletes or creates the same value twice. */}
      <AttributeForm key={savedVersion(attribute)} attribute={attribute} action={action} />
    </div>
  );
}

function AttributeForm({
  attribute,
  action,
}: {
  attribute: AdminAttribute | null;
  action: ReturnType<typeof useAction>;
}) {
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { msg, busy, run } = action;
  const list = adminPaths.attributes(locale);

  const nextKey = useRef(0);
  const newKey = () => `new-${nextKey.current++}`;
  const [rows, setRows] = useState<ValueRow[]>(
    () =>
      attribute?.values.map((v) => ({
        key: v.id,
        id: v.id,
        label: v.label,
        labelAr: v.labelAr,
        slug: v.slug,
        products: v._count.products,
      })) ?? [],
  );
  // The values live in state, not in form fields: compare them (in order) as well.
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty } = useFormDirty(
    formRef,
    JSON.stringify(rows.map(({ id, label, labelAr, slug }) => [id, label, labelAr, slug])),
  );

  const change = (key: string, patch: Partial<ValueRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (index: number, delta: number) =>
    setRows((rs) => {
      const next = [...rs];
      const [row] = next.splice(index, 1);
      next.splice(index + delta, 0, row!);
      return next;
    });
  const add = () =>
    setRows((rs) => [...rs, { key: newKey(), label: '', labelAr: '', slug: '', products: 0 }]);
  const remove = (key: string) => setRows((rs) => rs.filter((r) => r.key !== key));

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const slug = text(form, 'slug');
    const input = {
      name: text(form, 'name'),
      nameAr: text(form, 'nameAr'),
      allowMultiple: form.get('allowMultiple') === 'on',
      sortOrder: Math.max(0, Math.floor(Number(text(form, 'sortOrder')) || 0)),
    };
    let createdId: string | null = null;

    const ok = await run(
      async () => {
        const attributeId = attribute
          ? (await updateAttribute(attribute.id, { ...input, slug })).id
          : (createdId = (await createAttribute({ ...input, ...(slug ? { slug } : {}) })).id);

        // Values: removed ones first, then each remaining one in its new position.
        const kept = new Set(rows.map((r) => r.id).filter(Boolean));
        for (const v of attribute?.values ?? []) {
          if (!kept.has(v.id)) await deleteAttributeValue(attributeId, v.id);
        }
        for (const [sortOrder, r] of rows.entries()) {
          const value = { label: r.label.trim(), labelAr: r.labelAr.trim(), sortOrder };
          if (!r.id) {
            await createAttributeValue(attributeId, {
              ...value,
              ...(r.slug.trim() ? { slug: r.slug.trim() } : {}),
            });
            continue;
          }
          const before = attribute?.values.find((v) => v.id === r.id);
          const changed =
            !before ||
            before.label !== value.label ||
            before.labelAr !== value.labelAr ||
            before.slug !== r.slug.trim() ||
            before.sortOrder !== sortOrder;
          if (changed) {
            await updateAttributeValue(attributeId, r.id, { ...value, slug: r.slug.trim() });
          }
        }
      },
      {
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'attributeConflict'),
      },
    );

    if (!ok) {
      if (createdId) {
        // The new attribute saved before a value failed: continue on its own edit page,
        // so saving again does not create it twice.
        navigate(adminPaths.attribute(locale, createdId), {
          replace: true,
          state: {
            flash: { kind: 'error', text: t('adminCatalog', 'valuesSaveError') },
          } satisfies FlashState,
        });
      } else {
        // Reload what is saved; the form restarts from it if anything changed.
        await revalidator.revalidate();
      }
      return;
    }
    navigate(list, {
      state: { flash: { kind: 'success', text: t('admin', 'saved') } } satisfies FlashState,
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-1 flex-col space-y-6">
      <section className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2">
        <h2 className="font-display text-2xl text-forest sm:col-span-2">
          {t('adminCatalog', 'details')}
        </h2>
        <RequiredLegend className="sm:col-span-2" />
        <div>
          <Label htmlFor="name" required>
            {t('adminCatalog', 'nameFr')}
          </Label>
          <Input
            id="name"
            name="name"
            defaultValue={attribute?.name ?? ''}
            required
            maxLength={80}
          />
        </div>
        <div>
          <Label htmlFor="nameAr" required>
            {t('adminCatalog', 'nameAr')}
          </Label>
          <Input
            id="nameAr"
            name="nameAr"
            dir="rtl"
            defaultValue={attribute?.nameAr ?? ''}
            required
            maxLength={80}
          />
        </div>
        <div>
          <Label htmlFor="slug" required={Boolean(attribute)}>
            {t('adminCatalog', 'slug')}
          </Label>
          <Input
            id="slug"
            name="slug"
            dir="ltr"
            defaultValue={attribute?.slug ?? ''}
            required={Boolean(attribute)}
            maxLength={60}
            pattern={SLUG_HTML_PATTERN}
            aria-describedby="slug-hint"
          />
          <p id="slug-hint" className="mt-1 text-xs text-muted">
            {t('adminCatalog', attribute ? 'attributeSlugHintEdit' : 'slugHint')}
          </p>
        </div>
        <div>
          <Label htmlFor="sortOrder" required>
            {t('adminCatalog', 'sortOrder')}
          </Label>
          <Input
            id="sortOrder"
            name="sortOrder"
            type="number"
            min={0}
            max={10000}
            step={1}
            dir="ltr"
            defaultValue={attribute?.sortOrder ?? 0}
            required
          />
        </div>
        <div className="sm:col-span-2">
          <Checkbox
            id="allowMultiple"
            name="allowMultiple"
            label={t('adminCatalog', 'allowMultiple')}
            defaultChecked={attribute?.allowMultiple ?? false}
          />
        </div>
      </section>

      <section className="border border-line bg-white p-6" aria-labelledby="values-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="values-title" className="font-display text-2xl text-forest">
              {t('adminCatalog', 'valuesTitle')}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('adminCatalog', 'valuesHint')}</p>
          </div>
          <Button type="button" variant="secondary" onClick={add}>
            <Plus className="size-4" aria-hidden="true" />
            {t('adminCatalog', 'newValue')}
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="mt-6 border border-dashed border-line p-6 text-center text-sm text-muted">
            {t('adminCatalog', 'noValues')}
          </p>
        ) : (
          <ol className="mt-6 divide-y divide-line border-y border-line">
            {rows.map((r, i) => {
              const n = i + 1;
              return (
                <li key={r.key} className="grid gap-3 py-4 sm:grid-cols-12 sm:items-end">
                  <span className="text-sm text-muted tabular-nums sm:col-span-1 sm:pb-3">
                    {n}.
                  </span>
                  <div className="sm:col-span-3">
                    <Label htmlFor={`value-${r.key}-label`} required>
                      {t('adminCatalog', 'valueLabelFr')}
                    </Label>
                    <Input
                      id={`value-${r.key}-label`}
                      value={r.label}
                      onChange={(e) => change(r.key, { label: e.currentTarget.value })}
                      required
                      maxLength={80}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Label htmlFor={`value-${r.key}-labelAr`} required>
                      {t('adminCatalog', 'valueLabelAr')}
                    </Label>
                    <Input
                      id={`value-${r.key}-labelAr`}
                      dir="rtl"
                      value={r.labelAr}
                      onChange={(e) => change(r.key, { labelAr: e.currentTarget.value })}
                      required
                      maxLength={80}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor={`value-${r.key}-slug`} required={Boolean(r.id)}>
                      {t('adminCatalog', 'slug')}
                    </Label>
                    <Input
                      id={`value-${r.key}-slug`}
                      dir="ltr"
                      value={r.slug}
                      onChange={(e) => change(r.key, { slug: e.currentTarget.value })}
                      required={Boolean(r.id)}
                      placeholder={r.id ? undefined : t('adminCatalog', 'slugAuto')}
                      maxLength={60}
                      pattern={SLUG_HTML_PATTERN}
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-3 sm:justify-end">
                    <span className="me-auto text-xs text-muted tabular-nums sm:me-2">
                      {t('adminCatalog', 'productsCount', { count: r.products })}
                    </span>
                    <button
                      type="button"
                      className={iconButton}
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      aria-label={t('adminCatalog', 'moveValueUp', { index: n })}
                      title={t('adminCatalog', 'moveValueUp', { index: n })}
                    >
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      onClick={() => move(i, 1)}
                      disabled={i === rows.length - 1}
                      aria-label={t('adminCatalog', 'moveValueDown', { index: n })}
                      title={t('adminCatalog', 'moveValueDown', { index: n })}
                    >
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${iconButton} hover:text-danger`}
                      onClick={() => remove(r.key)}
                      disabled={r.products > 0}
                      aria-label={t('adminCatalog', 'removeValue', { index: n })}
                      title={
                        r.products > 0
                          ? t('adminCatalog', 'valueInUse')
                          : t('adminCatalog', 'removeValue', { index: n })
                      }
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <AdminFormActions
        busy={busy}
        cancelTo={list}
        msg={msg}
        dirty={attribute ? dirty : undefined}
        submitLabel={attribute ? undefined : t('adminCatalog', 'createAttribute')}
      />
    </form>
  );
}

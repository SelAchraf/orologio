import { useState, type FormEvent } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import {
  createAttribute,
  createAttributeValue,
  deleteAttribute,
  deleteAttributeValue,
  updateAttribute,
  updateAttributeValue,
} from '@/services/admin';
import type { AdminAttribute } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { SLUG_HTML_PATTERN, text } from '@/features/admin/catalog/form';
import { attributeName, valueLabel } from '@/features/catalog/attribute-labels';

export interface AdminAttributesData {
  attributes: AdminAttribute[];
}

type AttributeValue = AdminAttribute['values'][number];

const sortOrderOf = (form: FormData) =>
  Math.max(0, Math.floor(Number(text(form, 'sortOrder')) || 0));

/** Shared fields of the attribute and value forms: FR text, AR text, slug, sort order. */
function NameFields({
  prefix,
  frLabel,
  arLabel,
  fr,
  ar,
  slug,
  sortOrder,
  editing,
}: {
  prefix: string;
  frLabel: string;
  arLabel: string;
  fr: string;
  ar: string;
  slug: string;
  sortOrder: number;
  editing: boolean;
}) {
  const t = useT();
  return (
    <>
      <div>
        <Label htmlFor={`${prefix}-fr`}>{frLabel}</Label>
        <Input id={`${prefix}-fr`} name="fr" defaultValue={fr} required maxLength={80} />
      </div>
      <div>
        <Label htmlFor={`${prefix}-ar`}>{arLabel}</Label>
        <Input id={`${prefix}-ar`} name="ar" dir="rtl" defaultValue={ar} required maxLength={80} />
      </div>
      <div>
        <Label htmlFor={`${prefix}-slug`}>{t('adminCatalog', 'slug')}</Label>
        <Input
          id={`${prefix}-slug`}
          name="slug"
          dir="ltr"
          defaultValue={slug}
          required={editing}
          maxLength={60}
          pattern={SLUG_HTML_PATTERN}
          aria-describedby={`${prefix}-slug-hint`}
        />
        <p id={`${prefix}-slug-hint`} className="mt-1 text-xs text-muted">
          {t('adminCatalog', editing ? 'attributeSlugHintEdit' : 'slugHint')}
        </p>
      </div>
      <div>
        <Label htmlFor={`${prefix}-sort`}>{t('adminCatalog', 'sortOrder')}</Label>
        <Input
          id={`${prefix}-sort`}
          name="sortOrder"
          type="number"
          min={0}
          max={10000}
          step={1}
          dir="ltr"
          defaultValue={sortOrder}
          required
        />
      </div>
    </>
  );
}

function AttributeForm({
  attribute,
  onSaved,
  onClose,
}: {
  attribute: AdminAttribute | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { msg, busy, run } = useAction();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const slug = text(form, 'slug');
    const input = {
      name: text(form, 'fr'),
      nameAr: text(form, 'ar'),
      allowMultiple: form.get('allowMultiple') === 'on',
      sortOrder: sortOrderOf(form),
    };
    const ok = await run(
      () =>
        attribute
          ? updateAttribute(attribute.id, { ...input, slug })
          : createAttribute({ ...input, ...(slug ? { slug } : {}) }),
      {
        success: t('admin', 'saved'),
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'attributeConflict'),
      },
    );
    if (ok) {
      onSaved();
      if (!attribute) onClose();
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2">
      <h2 className="font-display text-2xl text-forest sm:col-span-2">
        {t('adminCatalog', attribute ? 'editAttribute' : 'newAttribute')}
      </h2>
      <NameFields
        prefix="attribute"
        frLabel={t('adminCatalog', 'nameFr')}
        arLabel={t('adminCatalog', 'nameAr')}
        fr={attribute?.name ?? ''}
        ar={attribute?.nameAr ?? ''}
        slug={attribute?.slug ?? ''}
        sortOrder={attribute?.sortOrder ?? 0}
        editing={Boolean(attribute)}
      />
      <div className="flex flex-wrap items-center gap-6 sm:col-span-2">
        <Checkbox
          id="allowMultiple"
          name="allowMultiple"
          label={t('adminCatalog', 'allowMultiple')}
          defaultChecked={attribute?.allowMultiple ?? false}
        />
        <Button type="submit" loading={busy}>
          {busy ? t('admin', 'saving') : t('admin', 'save')}
        </Button>
        <button type="button" onClick={onClose} className="text-sm underline underline-offset-4">
          {t('adminCatalog', 'close')}
        </button>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </div>
    </form>
  );
}

function ValueForm({
  attribute,
  value,
  onSaved,
  onClose,
}: {
  attribute: AdminAttribute;
  value: AttributeValue | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { msg, busy, run } = useAction();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const slug = text(form, 'slug');
    const input = {
      label: text(form, 'fr'),
      labelAr: text(form, 'ar'),
      sortOrder: sortOrderOf(form),
    };
    const ok = await run(
      () =>
        value
          ? updateAttributeValue(attribute.id, value.id, { ...input, slug })
          : createAttributeValue(attribute.id, { ...input, ...(slug ? { slug } : {}) }),
      {
        success: t('admin', 'saved'),
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'slugConflict'),
      },
    );
    if (ok) {
      onSaved();
      if (!value) onClose();
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="grid gap-4 border-t border-line bg-ivory p-6 sm:grid-cols-2"
    >
      <h3 className="font-display text-xl text-forest sm:col-span-2">
        {t('adminCatalog', value ? 'editValue' : 'newValue')} · {attributeName(attribute, locale)}
      </h3>
      <NameFields
        prefix={`value-${attribute.id}`}
        frLabel={t('adminCatalog', 'valueLabelFr')}
        arLabel={t('adminCatalog', 'valueLabelAr')}
        fr={value?.label ?? ''}
        ar={value?.labelAr ?? ''}
        slug={value?.slug ?? ''}
        sortOrder={value?.sortOrder ?? attribute.values.length}
        editing={Boolean(value)}
      />
      <div className="flex flex-wrap items-center gap-6 sm:col-span-2">
        <Button type="submit" loading={busy}>
          {busy ? t('admin', 'saving') : t('admin', 'save')}
        </Button>
        <button type="button" onClick={onClose} className="text-sm underline underline-offset-4">
          {t('adminCatalog', 'close')}
        </button>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </div>
    </form>
  );
}

function AttributeCard({
  attribute,
  onEdit,
  onChanged,
}: {
  attribute: AdminAttribute;
  onEdit: () => void;
  onChanged: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { msg, busy, run } = useAction();
  /** A value id, 'new', or null when the value form is closed. */
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const currentValue = attribute.values.find((v) => v.id === editingValue) ?? null;
  const usage = attribute.values.reduce((n, v) => n + v._count.products, 0);

  async function removeAttribute() {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteAttribute(attribute.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'attributeDeleteBlocked'),
    });
    if (ok) onChanged();
  }

  async function removeValue(value: AttributeValue) {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteAttributeValue(attribute.id, value.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'valueDeleteBlocked'),
    });
    if (ok) {
      if (editingValue === value.id) setEditingValue(null);
      onChanged();
    }
  }

  return (
    <section className="border border-line bg-white" aria-labelledby={`attr-${attribute.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-4 p-6">
        <div>
          <h2 id={`attr-${attribute.id}`} className="font-display text-2xl text-forest">
            {attributeName(attribute, locale)}
          </h2>
          <p className="mt-1 text-xs text-muted">
            <span dir="ltr">?{attribute.slug}=</span> ·{' '}
            {t('adminCatalog', attribute.allowMultiple ? 'multiSelect' : 'singleSelect')} ·{' '}
            {t('adminCatalog', 'productsCount', { count: usage })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <button
            type="button"
            onClick={() => setEditingValue('new')}
            className="underline underline-offset-4"
          >
            {t('adminCatalog', 'newValue')}
          </button>
          <button type="button" onClick={onEdit} className="underline underline-offset-4">
            {t('adminCatalog', 'edit')}
          </button>
          <button
            type="button"
            onClick={removeAttribute}
            disabled={busy}
            className="text-muted hover:text-danger disabled:opacity-50"
          >
            {t('adminCatalog', 'delete')}
          </button>
        </div>
      </div>
      {msg && (
        <div className="px-6 pb-4">
          <Notice kind={msg.kind}>{msg.text}</Notice>
        </div>
      )}

      {attribute.values.length === 0 ? (
        <p className="border-t border-line p-6 text-sm text-muted">
          {t('adminCatalog', 'noValues')}
        </p>
      ) : (
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-6 py-3 text-start">{t('adminCatalog', 'value')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'sortOrder')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'productsTitle')}</th>
                <th className="px-6 py-3">
                  <span className="sr-only">{t('adminCatalog', 'actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {attribute.values.map((v) => (
                <tr key={v.id} className="hover:bg-ivory">
                  <td className="px-6 py-3">
                    <span className="font-medium">{valueLabel(v, locale)}</span>
                    <span className="block text-xs text-muted" dir="ltr">
                      {v.slug}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">{v.sortOrder}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{v._count.products}</td>
                  <td className="px-6 py-3">
                    <div className="flex justify-end gap-4">
                      <button
                        type="button"
                        onClick={() => setEditingValue(v.id)}
                        className="underline underline-offset-4"
                      >
                        {t('adminCatalog', 'edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeValue(v)}
                        disabled={busy}
                        className="text-muted hover:text-danger disabled:opacity-50"
                      >
                        {t('adminCatalog', 'delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(editingValue === 'new' || currentValue) && (
        <ValueForm
          key={editingValue}
          attribute={attribute}
          value={currentValue}
          onSaved={onChanged}
          onClose={() => setEditingValue(null)}
        />
      )}
    </section>
  );
}

export function AdminAttributesPage() {
  const { attributes } = useLoaderData() as AdminAttributesData;
  const revalidator = useRevalidator();
  const t = useT();
  usePageMeta(t('adminCatalog', 'attributesTitle'));
  /** An attribute id, 'new', or null when the attribute form is closed. */
  const [editing, setEditing] = useState<string | null>(null);
  const current = attributes.find((a) => a.id === editing) ?? null;
  const refresh = () => revalidator.revalidate();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">
          {t('adminCatalog', 'attributesTitle')}
        </h1>
        <Button type="button" onClick={() => setEditing('new')}>
          {t('adminCatalog', 'newAttribute')}
        </Button>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'attributesHint')}</p>

      {(editing === 'new' || current) && (
        <AttributeForm
          key={editing}
          attribute={current}
          onSaved={refresh}
          onClose={() => setEditing(null)}
        />
      )}

      {attributes.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noAttributes')}
        </p>
      ) : (
        attributes.map((a) => (
          <AttributeCard
            key={a.id}
            attribute={a}
            onEdit={() => setEditing(a.id)}
            onChanged={refresh}
          />
        ))
      )}
    </div>
  );
}

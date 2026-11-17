import { useState, type FormEvent } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { ImageOff } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import {
  createCategory,
  deleteCategory,
  updateCategory,
  uploadCategoryImage,
} from '@/services/admin';
import type { AdminCategory } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { ApiError } from '@/services/api';
import { useAction } from '@/features/admin/useAction';
import { SLUG_HTML_PATTERN, text, textareaClass } from '@/features/admin/catalog/form';
import { CategoryImageField } from '@/features/admin/catalog/CategoryImageField';

export interface AdminCategoriesData {
  categories: AdminCategory[];
}

function CategoryForm({
  category,
  onSaved,
  onClose,
}: {
  category: AdminCategory | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { msg, busy, run } = useAction();
  const image = useAction();
  /** Image picked in the creation form; uploaded right after the category is created. */
  const [stagedImage, setStagedImage] = useState<File | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const slug = text(form, 'slug');
    const descriptionFr = text(form, 'descriptionFr');
    const descriptionAr = text(form, 'descriptionAr');
    const base = {
      nameFr: text(form, 'nameFr'),
      nameAr: text(form, 'nameAr'),
      sortOrder: Math.max(0, Math.floor(Number(text(form, 'sortOrder')) || 0)),
      isActive: form.get('isActive') === 'on',
    };
    let created: AdminCategory | undefined;
    const ok = await run(
      async () =>
        category
          ? updateCategory(category.id, {
              ...base,
              slug,
              descriptionFr: descriptionFr || null,
              descriptionAr: descriptionAr || null,
            })
          : (created = await createCategory({
              ...base,
              ...(slug ? { slug } : {}),
              ...(descriptionFr ? { descriptionFr } : {}),
              ...(descriptionAr ? { descriptionAr } : {}),
            })),
      {
        success: t('admin', 'saved'),
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'slugConflict'),
      },
    );
    if (ok && created && stagedImage) {
      // The creation form closes next, so a failed upload is reported before it does;
      // the category exists and its image can be added again from the edit form.
      const newId = created.id;
      try {
        await uploadCategoryImage(newId, stagedImage);
      } catch (err) {
        window.alert(
          t(
            'adminCatalog',
            err instanceof ApiError && err.status === 503 ? 'uploadsUnavailable' : 'imageInvalid',
          ),
        );
      }
    }
    if (ok) {
      onSaved();
      if (!category) onClose();
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2">
      <h2 className="font-display text-2xl text-forest sm:col-span-2">
        {t('adminCatalog', category ? 'editCategory' : 'newCategory')}
      </h2>
      <div>
        <Label htmlFor="nameFr">{t('adminCatalog', 'nameFr')}</Label>
        <Input
          id="nameFr"
          name="nameFr"
          defaultValue={category?.nameFr ?? ''}
          required
          maxLength={120}
        />
      </div>
      <div>
        <Label htmlFor="nameAr">{t('adminCatalog', 'nameAr')}</Label>
        <Input
          id="nameAr"
          name="nameAr"
          dir="rtl"
          defaultValue={category?.nameAr ?? ''}
          required
          maxLength={120}
        />
      </div>
      <div>
        <Label htmlFor="slug">{t('adminCatalog', 'slug')}</Label>
        <Input
          id="slug"
          name="slug"
          dir="ltr"
          defaultValue={category?.slug ?? ''}
          required={Boolean(category)}
          maxLength={80}
          pattern={SLUG_HTML_PATTERN}
          aria-describedby="slug-hint"
        />
        <p id="slug-hint" className="mt-1 text-xs text-muted">
          {t('adminCatalog', category ? 'slugHintEdit' : 'slugHint')}
        </p>
      </div>
      <div>
        <Label htmlFor="sortOrder">{t('adminCatalog', 'sortOrder')}</Label>
        <Input
          id="sortOrder"
          name="sortOrder"
          type="number"
          min={0}
          max={10000}
          step={1}
          dir="ltr"
          defaultValue={category?.sortOrder ?? 0}
          required
        />
      </div>
      <div>
        <Label htmlFor="descriptionFr">{t('adminCatalog', 'descriptionFr')}</Label>
        <textarea
          id="descriptionFr"
          name="descriptionFr"
          rows={4}
          className={textareaClass}
          defaultValue={category?.descriptionFr ?? ''}
          maxLength={2000}
        />
      </div>
      <div>
        <Label htmlFor="descriptionAr">{t('adminCatalog', 'descriptionAr')}</Label>
        <textarea
          id="descriptionAr"
          name="descriptionAr"
          rows={4}
          dir="rtl"
          className={textareaClass}
          defaultValue={category?.descriptionAr ?? ''}
          maxLength={2000}
        />
      </div>
      <div className="sm:col-span-2">
        <CategoryImageField
          category={category}
          staged={stagedImage}
          onStage={setStagedImage}
          onChanged={onSaved}
          action={image}
        />
        {image.msg && (
          <div className="mt-3">
            <Notice kind={image.msg.kind}>{image.msg.text}</Notice>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-6 sm:col-span-2">
        <Checkbox
          id="isActive"
          name="isActive"
          label={t('adminCatalog', 'activeOnSite')}
          defaultChecked={category?.isActive ?? true}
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

export function AdminCategoriesPage() {
  const { categories } = useLoaderData() as AdminCategoriesData;
  const revalidator = useRevalidator();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminCatalog', 'categoriesTitle'));
  /** A category id, 'new', or null when the form is closed. */
  const [editing, setEditing] = useState<string | null>(null);
  const { msg, busy, run } = useAction();
  const current = categories.find((c) => c.id === editing) ?? null;

  async function remove(category: AdminCategory) {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteCategory(category.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'categoryDeleteBlocked'),
    });
    if (ok) {
      if (editing === category.id) setEditing(null);
      revalidator.revalidate();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">
          {t('adminCatalog', 'categoriesTitle')}
        </h1>
        <Button type="button" onClick={() => setEditing('new')}>
          {t('adminCatalog', 'newCategory')}
        </Button>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'categoriesHint')}</p>

      {(editing === 'new' || current) && (
        <CategoryForm
          key={editing}
          category={current}
          onSaved={() => revalidator.revalidate()}
          onClose={() => setEditing(null)}
        />
      )}
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {categories.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noCategoriesYet')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'category')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'sortOrder')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'productsTitle')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'status')}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {categories.map((c) => (
                <tr key={c.id} className="hover:bg-ivory">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex aspect-3/2 w-16 shrink-0 items-center justify-center overflow-hidden border border-line bg-ivory">
                        {c.imageUrl ? (
                          <img
                            src={c.imageUrl}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : (
                          <ImageOff
                            className="size-4 text-muted"
                            aria-label={t('adminCatalog', 'categoryImageMissing')}
                          />
                        )}
                      </span>
                      <span>
                        <span className="font-medium">{pick(c, 'name', locale)}</span>
                        <span className="block text-xs text-muted" dir="ltr">
                          {c.slug}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">{c.sortOrder}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{c._count.products}</td>
                  <td className="px-4 py-3">
                    {t('adminCatalog', c.isActive ? 'active' : 'inactive')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-4">
                      <button
                        type="button"
                        onClick={() => setEditing(c.id)}
                        className="underline underline-offset-4"
                      >
                        {t('adminCatalog', 'edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(c)}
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
    </div>
  );
}

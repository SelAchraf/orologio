import { useRef, useState, type FormEvent } from 'react';
import { useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import {
  createCategory,
  removeCategoryImage,
  updateCategory,
  uploadCategoryImage,
} from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminCategory } from '@/types/admin';
import { Checkbox, Input, Label, RequiredLegend } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction, type ActionMessage } from '@/features/admin/useAction';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { SLUG_HTML_PATTERN, text, textareaClass } from '@/features/admin/catalog/form';
import { CategoryImageField } from '@/features/admin/catalog/CategoryImageField';
import {
  applyImageChange,
  imageChangeSnapshot,
  imageErrorKey,
  type ImageChange,
} from '@/features/admin/catalog/imageDraft';
import {
  AdminFormActions,
  AdminFormHeader,
  FlashNotice,
  type FlashState,
} from '@/features/admin/AdminFormPage';

export interface AdminCategoryEditData {
  /** null on the "new category" route. */
  category: AdminCategory | null;
}

export function AdminCategoryEditPage() {
  const { category } = useLoaderData() as AdminCategoryEditData;
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { msg, setMsg, busy, run } = useAction();
  /**
   * Picture change kept until Save (D-035). On the create page it can only be a new file,
   * uploaded right after the category is created.
   */
  const [imageChange, setImageChange] = useState<ImageChange>(null);
  const [imageMsg, setImageMsg] = useState<ActionMessage>(null);
  const [imageSaving, setImageSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useFormDirty(formRef, imageChangeSnapshot(imageChange));
  const saving = busy || imageSaving;
  const title = category ? pick(category, 'name', locale) : t('adminCatalog', 'newCategory');
  usePageMeta(title);
  const list = adminPaths.categories(locale);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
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
      async () => {
        if (category) {
          await updateCategory(category.id, {
            ...base,
            slug,
            descriptionFr: descriptionFr || null,
            descriptionAr: descriptionAr || null,
          });
          return;
        }
        created = await createCategory({
          ...base,
          ...(slug ? { slug } : {}),
          ...(descriptionFr ? { descriptionFr } : {}),
          ...(descriptionAr ? { descriptionAr } : {}),
        });
      },
      {
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'slugConflict'),
      },
    );
    if (!ok) return;

    if (category && imageChange) {
      setImageSaving(true);
      const failure = await applyImageChange(imageChange, {
        upload: (file) => uploadCategoryImage(category.id, file),
        remove: () => removeCategoryImage(category.id),
      });
      setImageSaving(false);
      if (failure) {
        // The fields are saved; the picture change stays pending so Save can be pressed again.
        reset('');
        revalidator.revalidate();
        const key = imageErrorKey(failure.step, failure.error);
        setMsg({ kind: 'error', text: key ? t('adminCatalog', key) : t('admin', 'saveError') });
        return;
      }
    }

    if (created && imageChange && 'file' in imageChange) {
      try {
        await uploadCategoryImage(created.id, imageChange.file);
      } catch (err) {
        // The category exists; open its edit page so the image can be added again.
        const message =
          err instanceof ApiError && err.status === 503
            ? t('adminCatalog', 'uploadsUnavailable')
            : t('adminCatalog', 'imageInvalid');
        navigate(adminPaths.category(locale, created.id), {
          replace: true,
          state: { flash: { kind: 'error', text: message } } satisfies FlashState,
        });
        return;
      }
    }
    navigate(list, {
      state: { flash: { kind: 'success', text: t('admin', 'saved') } } satisfies FlashState,
    });
  }

  return (
    <div className="flex flex-1 flex-col space-y-6">
      <AdminFormHeader
        backTo={list}
        backLabel={t('adminCatalog', 'backToCategories')}
        title={title}
      />
      <FlashNotice />
      <form ref={formRef} onSubmit={onSubmit} className="flex flex-1 flex-col space-y-6">
        <section className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2">
          <h2 className="font-display text-2xl text-forest sm:col-span-2">
            {t('adminCatalog', 'details')}
          </h2>
          <RequiredLegend className="sm:col-span-2" />
          <div>
            <Label htmlFor="nameFr" required>
              {t('adminCatalog', 'nameFr')}
            </Label>
            <Input
              id="nameFr"
              name="nameFr"
              defaultValue={category?.nameFr ?? ''}
              required
              maxLength={120}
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
              defaultValue={category?.nameAr ?? ''}
              required
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="slug" required={Boolean(category)}>
              {t('adminCatalog', 'slug')}
            </Label>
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
            <Checkbox
              id="isActive"
              name="isActive"
              label={t('adminCatalog', 'activeOnSite')}
              defaultChecked={category?.isActive ?? true}
            />
          </div>
        </section>

        <section className="border border-line bg-white p-6">
          <CategoryImageField
            savedUrl={category?.imageUrl ?? null}
            isNew={!category}
            change={imageChange}
            onChange={setImageChange}
            onMessage={setImageMsg}
            disabled={saving}
          />
          {imageMsg && (
            <div className="mt-3">
              <Notice kind={imageMsg.kind}>{imageMsg.text}</Notice>
            </div>
          )}
        </section>

        <AdminFormActions
          busy={saving}
          cancelTo={list}
          msg={msg}
          dirty={category ? dirty : undefined}
          submitLabel={category ? undefined : t('adminCatalog', 'createCategory')}
        />
      </form>
    </div>
  );
}

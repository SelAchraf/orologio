import { useRef, useState, type FormEvent } from 'react';
import { useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { createBrand, removeBrandImage, updateBrand, uploadBrandImage } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminBrand } from '@/types/admin';
import { Checkbox, Input, Label, RequiredLegend } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction, type ActionMessage } from '@/features/admin/useAction';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { SLUG_HTML_PATTERN, text } from '@/features/admin/catalog/form';
import { BrandImageField, BrandImagePending } from '@/features/admin/catalog/BrandImageField';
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

export interface AdminBrandEditData {
  /** null on the "new brand" route. */
  brand: AdminBrand | null;
}

export function AdminBrandEditPage() {
  const { brand } = useLoaderData() as AdminBrandEditData;
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { msg, setMsg, busy, run } = useAction();
  // Name typed so far, for the logo placeholder.
  const [name, setName] = useState(brand?.name ?? '');
  /**
   * Logo change kept until Save (D-035). On the create page it can only be a new file, uploaded
   * right after the brand is created.
   */
  const [logoChange, setLogoChange] = useState<ImageChange>(null);
  const [logoMsg, setLogoMsg] = useState<ActionMessage>(null);
  const [logoSaving, setLogoSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useFormDirty(formRef, imageChangeSnapshot(logoChange));
  const saving = busy || logoSaving;
  const title = brand ? brand.name : t('adminCatalog', 'newBrand');
  usePageMeta(title);
  const list = adminPaths.brands(locale);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const form = new FormData(e.currentTarget);
    const slug = text(form, 'slug');
    const base = { name: text(form, 'name'), isActive: form.get('isActive') === 'on' };
    let created: AdminBrand | undefined;
    const ok = await run(
      async () => {
        if (brand) {
          await updateBrand(brand.id, { ...base, slug });
          return;
        }
        created = await createBrand({ ...base, ...(slug ? { slug } : {}) });
      },
      {
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'brandConflict'),
      },
    );
    if (!ok) return;

    if (brand && logoChange) {
      setLogoSaving(true);
      const failure = await applyImageChange(logoChange, {
        upload: (file) => uploadBrandImage(brand.id, file),
        remove: () => removeBrandImage(brand.id),
      });
      setLogoSaving(false);
      if (failure) {
        // The fields are saved; the logo change stays pending so Save can be pressed again.
        reset('');
        revalidator.revalidate();
        const key = imageErrorKey(failure.step, failure.error);
        setMsg({ kind: 'error', text: key ? t('adminCatalog', key) : t('admin', 'saveError') });
        return;
      }
    }

    if (created && logoChange && 'file' in logoChange) {
      try {
        await uploadBrandImage(created.id, logoChange.file);
      } catch (err) {
        // The brand exists; open its edit page so the logo can be added again.
        const message =
          err instanceof ApiError && err.status === 503
            ? t('adminCatalog', 'uploadsUnavailable')
            : t('adminCatalog', 'imageInvalid');
        navigate(adminPaths.brand(locale, created.id), {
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
      <AdminFormHeader backTo={list} backLabel={t('adminCatalog', 'backToBrands')} title={title} />
      <FlashNotice />
      <form ref={formRef} onSubmit={onSubmit} className="flex flex-1 flex-col space-y-6">
        <section className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2">
          <h2 className="font-display text-2xl text-forest sm:col-span-2">
            {t('adminCatalog', 'details')}
          </h2>
          <RequiredLegend className="sm:col-span-2" />
          <div className="sm:col-span-2">
            <BrandImageField
              savedUrl={brand?.imageUrl ?? null}
              name={name}
              change={logoChange}
              onChange={setLogoChange}
              onMessage={setLogoMsg}
              disabled={saving}
            />
            {!brand && logoChange && (
              <p className="mt-2 text-xs text-muted">{t('adminCatalog', 'brandLogoPending')}</p>
            )}
            {brand && (
              <BrandImagePending
                change={logoChange}
                onUndo={() => {
                  setLogoMsg(null);
                  setLogoChange(null);
                }}
                disabled={saving}
              />
            )}
            {logoMsg && (
              <div className="mt-3">
                <Notice kind={logoMsg.kind}>{logoMsg.text}</Notice>
              </div>
            )}
          </div>
          <div>
            <Label htmlFor="name" required>
              {t('adminCatalog', 'brandName')}
            </Label>
            <Input
              id="name"
              name="name"
              defaultValue={brand?.name ?? ''}
              onChange={(e) => setName(e.currentTarget.value)}
              required
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="slug" required={Boolean(brand)}>
              {t('adminCatalog', 'slug')}
            </Label>
            <Input
              id="slug"
              name="slug"
              dir="ltr"
              defaultValue={brand?.slug ?? ''}
              required={Boolean(brand)}
              maxLength={80}
              pattern={SLUG_HTML_PATTERN}
              aria-describedby="slug-hint"
            />
            <p id="slug-hint" className="mt-1 text-xs text-muted">
              {t('adminCatalog', brand ? 'slugHintEdit' : 'slugHint')}
            </p>
          </div>
          <div className="sm:col-span-2">
            <Checkbox
              id="isActive"
              name="isActive"
              label={t('adminCatalog', 'activeOnSite')}
              defaultChecked={brand?.isActive ?? true}
            />
          </div>
        </section>

        <AdminFormActions
          busy={saving}
          cancelTo={list}
          msg={msg}
          dirty={brand ? dirty : undefined}
          submitLabel={brand ? undefined : t('adminCatalog', 'createBrand')}
        />
      </form>
    </div>
  );
}

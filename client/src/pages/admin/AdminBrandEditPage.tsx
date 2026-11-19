import { useRef, useState, type FormEvent } from 'react';
import { useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { createBrand, updateBrand, uploadBrandImage } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminBrand } from '@/types/admin';
import { Checkbox, Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { SLUG_HTML_PATTERN, text } from '@/features/admin/catalog/form';
import { BrandImageField } from '@/features/admin/catalog/BrandImageField';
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
  const { msg, busy, run } = useAction();
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty } = useFormDirty(formRef);
  const logo = useAction();
  // Name typed so far, for the logo placeholder; a logo chosen before the brand exists waits here.
  const [name, setName] = useState(brand?.name ?? '');
  const [stagedLogo, setStagedLogo] = useState<File | null>(null);
  const title = brand ? brand.name : t('adminCatalog', 'newBrand');
  usePageMeta(title);
  const list = adminPaths.brands(locale);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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

    if (created && stagedLogo) {
      try {
        await uploadBrandImage(created.id, stagedLogo);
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
          <div className="sm:col-span-2">
            <BrandImageField
              brand={brand}
              name={name}
              staged={stagedLogo}
              onStage={setStagedLogo}
              onChanged={() => revalidator.revalidate()}
              action={logo}
            />
            {!brand && stagedLogo && (
              <p className="mt-2 text-xs text-muted">{t('adminCatalog', 'brandLogoPending')}</p>
            )}
            {logo.msg && (
              <div className="mt-3">
                <Notice kind={logo.msg.kind}>{logo.msg.text}</Notice>
              </div>
            )}
          </div>
          <div>
            <Label htmlFor="name">{t('adminCatalog', 'brandName')}</Label>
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
            <Label htmlFor="slug">{t('adminCatalog', 'slug')}</Label>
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
          busy={busy}
          cancelTo={list}
          msg={msg}
          dirty={brand ? dirty : undefined}
          submitLabel={brand ? undefined : t('adminCatalog', 'createBrand')}
        />
      </form>
    </div>
  );
}

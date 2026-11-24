import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { adminPaths, paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import {
  createProduct,
  deleteProduct,
  deleteProductImage,
  reorderProductImages,
  updateProduct,
  updateProductImage,
  uploadProductImage,
} from '@/services/admin';
import type {
  AdminAttribute,
  AdminBrand,
  AdminCategory,
  AdminProduct,
  FeaturedSlots,
  ProductInput,
} from '@/types/admin';
import { Checkbox, Input, Label, Select } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { AdminFormActions, FlashNotice, type FlashState } from '@/features/admin/AdminFormPage';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { readVariant, SLUG_HTML_PATTERN, text, textareaClass } from '@/features/admin/catalog/form';
import {
  collectFieldErrors,
  fieldA11y,
  type FieldErrors,
} from '@/features/admin/catalog/fieldErrors';
import { FieldError, FieldHint } from '@/features/admin/catalog/FieldError';
import { VariantFields } from '@/features/admin/catalog/VariantFields';
import { barcodeErrorMessage } from '@/features/admin/catalog/barcodeMessages';
import { VariantsEditor } from '@/features/admin/catalog/VariantsEditor';
import { ProductImagesField } from '@/features/admin/catalog/ProductImagesField';
import {
  applyProductImages,
  countImageSteps,
  draftFromSaved,
  imageErrorKey,
  pendingImagesSnapshot,
  revokeDropped,
  withKnownVariants,
  type DraftImage,
  type ProductImageApi,
} from '@/features/admin/catalog/imageDraft';
import { attributeName, valueLabel } from '@/features/catalog/attribute-labels';

export interface AdminProductEditData {
  /** null on the "new product" route. */
  product: AdminProduct | null;
  categories: AdminCategory[];
  brands: AdminBrand[];
  attributes: AdminAttribute[];
  /** Featured products and the limit (D-039); the checkbox is locked when no slot is left. */
  featured: FeaturedSlots;
}

/**
 * The product form element is the sticky action bar; every product field joins it through the
 * `form` attribute. That lets the variants and images cards keep their own forms on the same page
 * without nesting forms.
 */
const FORM_ID = 'product-form';
/** Prefix of the first-variant inputs on the create page (ids `first-sku`, `first-price`…). */
const FIRST = 'first';

const imageApi: ProductImageApi = {
  remove: deleteProductImage,
  upload: (productId, file, variantId) => uploadProductImage(productId, file, { variantId }),
  link: (productId, imageId, variantId) => updateProductImage(productId, imageId, { variantId }),
  reorder: reorderProductImages,
};

/** Each attribute posts its value ids under `attr-<id>` (a select, or checkboxes when multiple). */
function readProduct(form: FormData, attributes: AdminAttribute[]): ProductInput {
  return {
    nameFr: text(form, 'nameFr'),
    nameAr: text(form, 'nameAr'),
    descriptionFr: text(form, 'descriptionFr'),
    descriptionAr: text(form, 'descriptionAr'),
    brandId: text(form, 'brandId') || null,
    categoryIds: form.getAll('categoryIds').map(String),
    attributeValueIds: attributes.flatMap((a) =>
      form.getAll(`attr-${a.id}`).map(String).filter(Boolean),
    ),
    isFeatured: form.get('isFeatured') === 'on',
  };
}

function Card({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="@container border border-line bg-white p-6" aria-labelledby={id}>
      <h2 id={id} className="font-display text-2xl text-forest">
        {title}
      </h2>
      {hint && <p className="mt-1 max-w-3xl text-sm text-muted">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Published / draft, with the same dot as the products table. */
function StatusBadge({ published }: { published: boolean }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap">
      <span
        className={`size-2 rounded-full ${published ? 'bg-success' : 'bg-muted'}`}
        aria-hidden="true"
      />
      {t('adminCatalog', published ? 'published' : 'draft')}
    </span>
  );
}

function ProductEditor({
  product,
  categories,
  brands,
  attributes,
  featured,
}: AdminProductEditData) {
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { msg, setMsg, busy, run } = useAction();
  const [errors, setErrors] = useState<FieldErrors>({});
  const featuredFull = !product?.isFeatured && featured.count >= featured.max;
  /**
   * The gallery as it will be after Save: saved images and new files, in order (D-035). On the
   * create page it holds only new files, uploaded once the product exists.
   */
  const [draftImages, setDraftImages] = useState<DraftImage[]>(() =>
    draftFromSaved(product?.images ?? []),
  );
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // A variant deleted on this page shares its images on the server; forget links to it here too.
  const images = product
    ? withKnownVariants(draftImages, new Set(product.variants.map((v) => v.id)))
    : draftImages;
  const pendingImages = product ? pendingImagesSnapshot(product.images, images) : '';
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useFormDirty(formRef, pendingImages);
  const selected = new Set(product?.categories.map((c) => c.id));
  const selectedValues = new Set(product?.attributeValues.map((v) => v.id));
  // Also wait for fresh product data, which the next image save compares against.
  const saving = busy || progress !== null || revalidator.state !== 'idle';
  const onChanged = () => revalidator.revalidate();

  /** Shared props for a product field: attached to the bar form, with its hint and error. */
  const field = (id: string, hintId?: string) => ({
    id,
    form: FORM_ID,
    ...fieldA11y(errors, id, hintId),
  });

  function messageFor(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
    const v = el.validity;
    if (v.valueMissing) return t('admin', 'required');
    if (v.customError) return el.validationMessage;
    if (v.patternMismatch) {
      if (el.name === 'slug') return t('adminCatalog', 'slugFormat');
      if (el.name === 'sku') return t('adminCatalog', 'skuFormat');
      return t('adminCatalog', 'fieldFormat');
    }
    if (v.rangeUnderflow || v.rangeOverflow || v.stepMismatch) {
      return t('adminCatalog', 'fieldRange');
    }
    return t('adminCatalog', 'fieldInvalid');
  }

  // Typing in a flagged field clears its message.
  function clearError(e: FormEvent<HTMLDivElement>) {
    const id = (e.target as HTMLElement).id;
    if (!id || !errors[id]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const found = collectFieldErrors(formEl, messageFor);
    const variant = product ? null : readVariant(form);
    const priceId = `${FIRST}-price`;
    if (!product && !variant && !found.errors[priceId]) {
      found.errors[priceId] = t('adminCatalog', 'invalidPrice');
    }
    const firstInvalid = found.first ?? document.getElementById(priceId);
    if (Object.keys(found.errors).length) {
      setErrors(found.errors);
      setMsg({ kind: 'error', text: t('adminCatalog', 'fixErrors') });
      firstInvalid?.focus();
      firstInvalid?.scrollIntoView({ block: 'center' });
      return;
    }
    setErrors({});

    const input = readProduct(form, attributes);
    const slug = text(form, 'slug');
    const text409 = {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'productConflict'),
      codes: { FEATURED_LIMIT: t('adminCatalog', 'featuredLimitError', { max: featured.max }) },
      // A barcode (or SKU) already used elsewhere names its owner (D-043).
      describe: (err: unknown) => barcodeErrorMessage(err, t, locale),
    };

    if (product) {
      const ok = await run(
        () =>
          updateProduct(product.id, {
            ...input,
            slug,
            isPublished: form.get('isPublished') === 'on',
          }),
        text409,
      );
      if (!ok) return;

      // The fields are saved; now the pending image changes, in a safe order (D-035).
      if (pendingImages) {
        const total = countImageSteps(product.images, images);
        let done = 0;
        setProgress({ done, total });
        const result = await applyProductImages(product.id, product.images, images, imageApi, () =>
          setProgress({ done: ++done, total }),
        );
        setProgress(null);
        revokeDropped(images, result.draft);
        if (result.failure) {
          // Keep what was not applied as pending, so Save can be pressed again.
          setDraftImages(result.draft);
          reset('');
          revalidator.revalidate();
          const key = imageErrorKey(result.failure.step, result.failure.error);
          setMsg({
            kind: 'error',
            text: key ? t('adminCatalog', key) : t('admin', 'saveError'),
          });
          return;
        }
      }
      // Like the category and brand pages: a successful save returns to the list with a notice.
      navigate(adminPaths.products(locale), {
        state: { flash: { kind: 'success', text: t('admin', 'saved') } } satisfies FlashState,
      });
      return;
    }

    if (!variant) return;
    let created: AdminProduct | undefined;
    const ok = await run(async () => {
      created = await createProduct({
        ...input,
        ...(slug ? { slug } : {}),
        variants: [{ ...variant, isDefault: true }],
      });
    }, text409);
    if (!ok || !created) return;

    // The product exists now: send the staged images in the order they were arranged.
    let failed = 0;
    const files = images.flatMap((i) => (i.file ? [i.file] : []));
    if (files.length) {
      setProgress({ done: 0, total: files.length });
      for (const [i, file] of files.entries()) {
        try {
          await uploadProductImage(created.id, file, {});
        } catch {
          failed += 1;
        }
        setProgress({ done: i + 1, total: files.length });
      }
    }
    navigate(adminPaths.product(locale, created.id), {
      state: {
        flash: failed
          ? { kind: 'error', text: t('adminCatalog', 'imagesUploadFailed', { count: failed }) }
          : { kind: 'success', text: t('adminCatalog', 'productCreated') },
      } satisfies FlashState,
    });
  }

  const inactive = ` (${t('adminCatalog', 'inactive')})`;

  return (
    <>
      <div
        className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]"
        onInput={clearError}
        onChange={clearError}
      >
        {/* Main column */}
        <div className="min-w-0 space-y-6">
          <Card
            id="basic-title"
            title={t('adminCatalog', 'basicInfo')}
            hint={t('adminCatalog', 'basicInfoHint')}
          >
            <div className="grid gap-4 @xl:grid-cols-2">
              <div>
                <Label htmlFor="nameFr" required>
                  {t('adminCatalog', 'nameFr')}
                </Label>
                <Input
                  {...field('nameFr')}
                  name="nameFr"
                  defaultValue={product?.nameFr ?? ''}
                  placeholder={t('adminCatalog', 'nameFrPlaceholder')}
                  required
                  maxLength={160}
                />
                <FieldError errors={errors} id="nameFr" />
              </div>
              <div>
                <Label htmlFor="nameAr" required>
                  {t('adminCatalog', 'nameAr')}
                </Label>
                <Input
                  {...field('nameAr')}
                  name="nameAr"
                  dir="rtl"
                  defaultValue={product?.nameAr ?? ''}
                  placeholder={t('adminCatalog', 'nameArPlaceholder')}
                  required
                  maxLength={160}
                />
                <FieldError errors={errors} id="nameAr" />
              </div>
              <div className="@xl:col-span-2">
                <Label htmlFor="slug" required={Boolean(product)}>
                  {t('adminCatalog', 'slug')}
                </Label>
                <Input
                  {...field('slug', 'slug-hint')}
                  name="slug"
                  dir="ltr"
                  defaultValue={product?.slug ?? ''}
                  placeholder={t('adminCatalog', 'slugPlaceholder')}
                  required={Boolean(product)}
                  maxLength={80}
                  pattern={SLUG_HTML_PATTERN}
                />
                <FieldHint id="slug-hint">
                  {t('adminCatalog', product ? 'slugHintEdit' : 'slugHint')}
                </FieldHint>
                <FieldError errors={errors} id="slug" />
              </div>
              <div>
                <Label htmlFor="descriptionFr" required>
                  {t('adminCatalog', 'descriptionFr')}
                </Label>
                <textarea
                  {...field('descriptionFr')}
                  name="descriptionFr"
                  rows={9}
                  className={textareaClass}
                  defaultValue={product?.descriptionFr ?? ''}
                  placeholder={t('adminCatalog', 'descriptionFrPlaceholder')}
                  required
                  maxLength={10000}
                />
                <FieldError errors={errors} id="descriptionFr" />
              </div>
              <div>
                <Label htmlFor="descriptionAr" required>
                  {t('adminCatalog', 'descriptionAr')}
                </Label>
                <textarea
                  {...field('descriptionAr')}
                  name="descriptionAr"
                  rows={9}
                  dir="rtl"
                  className={textareaClass}
                  defaultValue={product?.descriptionAr ?? ''}
                  placeholder={t('adminCatalog', 'descriptionArPlaceholder')}
                  required
                  maxLength={10000}
                />
                <FieldError errors={errors} id="descriptionAr" />
              </div>
            </div>
          </Card>

          {product ? (
            <VariantsEditor product={product} onChanged={onChanged} />
          ) : (
            <Card
              id="pricing-title"
              title={t('adminCatalog', 'variantsTitle')}
              hint={t('adminCatalog', 'firstVariantHint')}
            >
              <div className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-4">
                <VariantFields prefix={FIRST} withStock form={FORM_ID} errors={errors} />
              </div>
            </Card>
          )}

          <Card
            id="attributes-title"
            title={t('adminCatalog', 'attributesTitle')}
            hint={t('adminCatalog', 'productAttributesHint')}
          >
            {attributes.length === 0 ? (
              <p className="text-sm text-muted">{t('adminCatalog', 'noAttributes')}</p>
            ) : (
              <div className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3">
                {attributes.map((a) =>
                  a.allowMultiple ? (
                    <fieldset key={a.id}>
                      <legend className="mb-1.5 text-sm font-medium text-charcoal">
                        {attributeName(a, locale)}
                      </legend>
                      <div className="flex flex-wrap gap-x-5">
                        {a.values.map((v) => (
                          <Checkbox
                            key={v.id}
                            id={`attr-${a.id}-${v.id}`}
                            form={FORM_ID}
                            name={`attr-${a.id}`}
                            value={v.id}
                            label={valueLabel(v, locale)}
                            defaultChecked={selectedValues.has(v.id)}
                          />
                        ))}
                      </div>
                    </fieldset>
                  ) : (
                    <div key={a.id}>
                      <Label htmlFor={`attr-${a.id}`}>{attributeName(a, locale)}</Label>
                      <Select
                        id={`attr-${a.id}`}
                        form={FORM_ID}
                        name={`attr-${a.id}`}
                        defaultValue={a.values.find((v) => selectedValues.has(v.id))?.id ?? ''}
                      >
                        <option value="">{t('adminCatalog', 'notSpecified')}</option>
                        {a.values.map((v) => (
                          <option key={v.id} value={v.id}>
                            {valueLabel(v, locale)}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ),
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Side column */}
        <div className="min-w-0 space-y-6">
          <Card id="status-title" title={t('adminCatalog', 'statusTitle')}>
            <div className="flex items-center justify-between gap-4">
              <StatusBadge published={product?.isPublished ?? false} />
              {product?.isPublished && (
                <Link
                  to={paths.product(locale, product.slug)}
                  className="text-sm underline underline-offset-4"
                >
                  {t('adminCatalog', 'viewOnSite')}
                </Link>
              )}
            </div>
            <div className="mt-4 space-y-1 border-t border-line pt-3">
              {product ? (
                <div>
                  <Checkbox
                    id="isPublished"
                    form={FORM_ID}
                    name="isPublished"
                    label={t('adminCatalog', 'isPublished')}
                    defaultChecked={product.isPublished}
                    aria-describedby="isPublished-hint"
                  />
                  <p id="isPublished-hint" className="ms-7 text-xs text-muted">
                    {t('adminCatalog', 'publishHint')}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted">{t('adminCatalog', 'draftHint')}</p>
              )}
              <div>
                <Checkbox
                  id="isFeatured"
                  form={FORM_ID}
                  name="isFeatured"
                  label={t('adminCatalog', 'isFeatured')}
                  defaultChecked={product?.isFeatured ?? false}
                  // A product already featured keeps its slot; another one needs a free slot.
                  disabled={featuredFull}
                  aria-describedby="isFeatured-hint"
                />
                <p id="isFeatured-hint" className="ms-7 text-xs text-muted">
                  {featuredFull
                    ? t('adminCatalog', 'featuredLimitHint', { max: featured.max })
                    : t('adminCatalog', 'featuredSlots', { ...featured })}
                </p>
              </div>
            </div>
          </Card>

          <ProductImagesField
            images={images}
            onChange={setDraftImages}
            variants={product?.variants ?? null}
            disabled={saving}
          />

          <Card
            id="category-title"
            title={t('adminCatalog', 'categoryTitle')}
            hint={t('adminCatalog', 'productCategoriesHint')}
          >
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-charcoal">
                {t('adminCatalog', 'categories')}
              </legend>
              {categories.length === 0 ? (
                <p className="text-sm text-muted">{t('adminCatalog', 'noCategories')}</p>
              ) : (
                <div className="flex flex-col">
                  {categories.map((c) => (
                    <Checkbox
                      key={c.id}
                      id={`cat-${c.id}`}
                      form={FORM_ID}
                      name="categoryIds"
                      value={c.id}
                      label={`${pick(c, 'name', locale)}${c.isActive ? '' : inactive}`}
                      defaultChecked={selected.has(c.id)}
                    />
                  ))}
                </div>
              )}
            </fieldset>
            <div className="mt-4 border-t border-line pt-4">
              <Label htmlFor="brandId">{t('adminCatalog', 'brand')}</Label>
              <Select
                id="brandId"
                form={FORM_ID}
                name="brandId"
                defaultValue={product?.brand?.id ?? ''}
              >
                <option value="">{t('adminCatalog', 'noBrand')}</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {b.isActive ? '' : inactive}
                  </option>
                ))}
              </Select>
            </div>
          </Card>

          {product && <DeleteProduct product={product} />}
        </div>
      </div>

      {/* The product form has no visible content: every field and the bar's Save button join it
          through the `form` attribute. */}
      <form ref={formRef} id={FORM_ID} noValidate onSubmit={onSubmit} className="hidden" />
      <AdminFormActions
        form={FORM_ID}
        busy={saving}
        cancelTo={adminPaths.products(locale)}
        msg={msg}
        dirty={product ? dirty : undefined}
        submitLabel={product ? undefined : t('adminCatalog', 'create')}
        busyLabel={progress ? t('adminCatalog', 'uploadingImages', progress) : undefined}
        hint={t('adminCatalog', product ? 'editBarHint' : 'createBarHint')}
      />
    </>
  );
}

function DeleteProduct({ product }: { product: AdminProduct }) {
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const { msg, busy, run } = useAction();

  async function remove() {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteProduct(product.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'deleteProductBlocked'),
    });
    if (ok) navigate(adminPaths.products(locale));
  }

  return (
    <section className="border border-line bg-white p-6" aria-labelledby="delete-title">
      <h2 id="delete-title" className="text-sm font-semibold text-danger">
        {t('adminCatalog', 'deleteProduct')}
      </h2>
      <p className="mt-1 text-sm text-muted">{t('adminCatalog', 'deleteProductHint')}</p>
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="mt-4 min-h-11 border border-danger px-4 py-2 text-sm text-danger transition-colors hover:bg-danger hover:text-ivory disabled:opacity-50"
      >
        {t('adminCatalog', 'deleteProduct')}
      </button>
      {msg && (
        <div className="mt-3">
          <Notice kind={msg.kind}>{msg.text}</Notice>
        </div>
      )}
    </section>
  );
}

export function AdminProductEditPage() {
  const data = useLoaderData() as AdminProductEditData;
  const { product } = data;
  const { locale } = useLocale();
  const t = useT();
  const title = t('adminCatalog', product ? 'editProductTitle' : 'createProductTitle');
  usePageMeta(product ? `${title} · ${pick(product, 'name', locale)}` : title);

  return (
    <div className="flex flex-1 flex-col space-y-6">
      <Link
        to={adminPaths.products(locale)}
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-forest"
      >
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        {t('adminCatalog', 'backToProducts')}
      </Link>
      <div>
        <h1 className="font-display text-display-3 text-forest">{title}</h1>
        {product && <p className="mt-1 text-muted">{pick(product, 'name', locale)}</p>}
        <p className="mt-2 text-xs text-muted">
          <span className="text-danger" aria-hidden="true">
            *
          </span>{' '}
          {t('adminCatalog', 'requiredLegend')}
        </p>
      </div>
      <FlashNotice />

      <ProductEditor key={product?.id ?? 'new'} {...data} />
    </div>
  );
}

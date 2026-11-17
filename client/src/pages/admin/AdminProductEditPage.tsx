import type { FormEvent } from 'react';
import { Link, useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { adminPaths, paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { createProduct, deleteProduct, updateProduct } from '@/services/admin';
import type {
  AdminAttribute,
  AdminBrand,
  AdminCategory,
  AdminProduct,
  ProductInput,
} from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label, Select } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { readVariant, SLUG_HTML_PATTERN, text, textareaClass } from '@/features/admin/catalog/form';
import { VariantFields } from '@/features/admin/catalog/VariantFields';
import { VariantsEditor } from '@/features/admin/catalog/VariantsEditor';
import { ImagesEditor } from '@/features/admin/catalog/ImagesEditor';
import { attributeName, valueLabel } from '@/features/catalog/attribute-labels';

export interface AdminProductEditData {
  /** null on the "new product" route. */
  product: AdminProduct | null;
  categories: AdminCategory[];
  brands: AdminBrand[];
  attributes: AdminAttribute[];
}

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

function DetailsForm({ product, categories, brands, attributes }: AdminProductEditData) {
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { msg, setMsg, busy, run } = useAction();
  const selected = new Set(product?.categories.map((c) => c.id));
  const selectedValues = new Set(product?.attributeValues.map((v) => v.id));

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input = readProduct(form, attributes);
    const slug = text(form, 'slug');
    const text409 = {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'productConflict'),
    };

    if (product) {
      const ok = await run(
        () =>
          updateProduct(product.id, {
            ...input,
            slug,
            isPublished: form.get('isPublished') === 'on',
          }),
        { ...text409, success: t('admin', 'saved') },
      );
      if (ok) revalidator.revalidate();
      return;
    }

    const variant = readVariant(form);
    if (!variant) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'invalidPrice') });
      return;
    }
    let created: AdminProduct | undefined;
    const ok = await run(async () => {
      created = await createProduct({
        ...input,
        ...(slug ? { slug } : {}),
        variants: [{ ...variant, isDefault: true }],
      });
    }, text409);
    if (ok && created) navigate(adminPaths.product(locale, created.id));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2">
        <h2 className="font-display text-2xl text-forest sm:col-span-2">
          {t('adminCatalog', 'details')}
        </h2>
        <div>
          <Label htmlFor="nameFr">{t('adminCatalog', 'nameFr')}</Label>
          <Input
            id="nameFr"
            name="nameFr"
            defaultValue={product?.nameFr ?? ''}
            required
            maxLength={160}
          />
        </div>
        <div>
          <Label htmlFor="nameAr">{t('adminCatalog', 'nameAr')}</Label>
          <Input
            id="nameAr"
            name="nameAr"
            dir="rtl"
            defaultValue={product?.nameAr ?? ''}
            required
            maxLength={160}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="slug">{t('adminCatalog', 'slug')}</Label>
          <Input
            id="slug"
            name="slug"
            dir="ltr"
            defaultValue={product?.slug ?? ''}
            required={Boolean(product)}
            maxLength={80}
            pattern={SLUG_HTML_PATTERN}
            aria-describedby="slug-hint"
          />
          <p id="slug-hint" className="mt-1 text-xs text-muted">
            {t('adminCatalog', product ? 'slugHintEdit' : 'slugHint')}
          </p>
        </div>
        <div>
          <Label htmlFor="descriptionFr">{t('adminCatalog', 'descriptionFr')}</Label>
          <textarea
            id="descriptionFr"
            name="descriptionFr"
            rows={10}
            className={textareaClass}
            defaultValue={product?.descriptionFr ?? ''}
            required
            maxLength={10000}
          />
        </div>
        <div>
          <Label htmlFor="descriptionAr">{t('adminCatalog', 'descriptionAr')}</Label>
          <textarea
            id="descriptionAr"
            name="descriptionAr"
            rows={10}
            dir="rtl"
            className={textareaClass}
            defaultValue={product?.descriptionAr ?? ''}
            required
            maxLength={10000}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="brandId">{t('adminCatalog', 'brand')}</Label>
          <Select id="brandId" name="brandId" defaultValue={product?.brand?.id ?? ''}>
            <option value="">{t('adminCatalog', 'noBrand')}</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
                {b.isActive ? '' : ` (${t('adminCatalog', 'inactive')})`}
              </option>
            ))}
          </Select>
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm font-medium text-charcoal">
            {t('adminCatalog', 'categories')}
          </legend>
          {categories.length === 0 ? (
            <p className="text-sm text-muted">{t('adminCatalog', 'noCategories')}</p>
          ) : (
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {categories.map((c) => (
                <Checkbox
                  key={c.id}
                  id={`cat-${c.id}`}
                  name="categoryIds"
                  value={c.id}
                  label={`${pick(c, 'name', locale)}${c.isActive ? '' : ` (${t('adminCatalog', 'inactive')})`}`}
                  defaultChecked={selected.has(c.id)}
                />
              ))}
            </div>
          )}
        </fieldset>
        <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-3">
          <legend className="mb-2 text-sm font-medium text-charcoal">
            {t('adminCatalog', 'attributesTitle')}
          </legend>
          {attributes.length === 0 && (
            <p className="text-sm text-muted">{t('adminCatalog', 'noAttributes')}</p>
          )}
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
        </fieldset>
        <div className="flex flex-wrap gap-x-8 gap-y-2 sm:col-span-2">
          <Checkbox
            id="isFeatured"
            name="isFeatured"
            label={t('adminCatalog', 'isFeatured')}
            defaultChecked={product?.isFeatured ?? false}
          />
          {product && (
            <Checkbox
              id="isPublished"
              name="isPublished"
              label={t('adminCatalog', 'isPublished')}
              defaultChecked={product.isPublished}
            />
          )}
        </div>
      </section>

      {!product && (
        <section className="grid gap-3 border border-line bg-white p-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <h2 className="font-display text-2xl text-forest">
              {t('adminCatalog', 'firstVariant')}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('adminCatalog', 'firstVariantHint')}</p>
          </div>
          <VariantFields prefix="first" withStock />
        </section>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={busy}>
          {product ? t('admin', 'save') : t('adminCatalog', 'create')}
        </Button>
        {!product && <p className="text-sm text-muted">{t('adminCatalog', 'draftHint')}</p>}
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </div>
    </form>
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
    <section className="border border-line bg-white p-6">
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'deleteProductHint')}</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="border border-danger px-4 py-2 text-sm text-danger hover:bg-danger hover:text-ivory disabled:opacity-50"
        >
          {t('adminCatalog', 'deleteProduct')}
        </button>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </div>
    </section>
  );
}

export function AdminProductEditPage() {
  const data = useLoaderData() as AdminProductEditData;
  const { product } = data;
  const revalidator = useRevalidator();
  const { locale } = useLocale();
  const t = useT();
  const title = product ? pick(product, 'name', locale) : t('adminCatalog', 'newProduct');
  usePageMeta(title);
  const onChanged = () => revalidator.revalidate();

  return (
    <div className="space-y-6">
      <Link
        to={adminPaths.products(locale)}
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-forest"
      >
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        {t('adminCatalog', 'backToProducts')}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">{title}</h1>
        {product?.isPublished && (
          <Link
            to={paths.product(locale, product.slug)}
            className="text-sm underline underline-offset-4"
          >
            {t('adminCatalog', 'viewOnSite')}
          </Link>
        )}
      </div>

      <DetailsForm key={product?.id ?? 'new'} {...data} />
      {product && (
        <>
          <VariantsEditor product={product} onChanged={onChanged} />
          <ImagesEditor product={product} onChanged={onChanged} />
          <DeleteProduct product={product} />
        </>
      )}
    </div>
  );
}

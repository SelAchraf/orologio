import { Form, Link, useLoaderData, useRevalidator, useSearchParams } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { deleteProduct } from '@/services/admin';
import type { PageMeta } from '@/types/catalog';
import type { AdminProduct, FeaturedSlots } from '@/types/admin';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { Pagination } from '@/features/catalog/Pagination';
import { useAction } from '@/features/admin/useAction';
import { FlashNotice } from '@/features/admin/AdminFormPage';
import { cdnImage } from '@/lib/image';

export interface AdminProductsData {
  products: AdminProduct[];
  meta: PageMeta;
  featured: FeaturedSlots;
}

/** Lowest price among active variants, for display only. */
function priceFrom(product: AdminProduct) {
  const prices = product.variants.filter((v) => v.isActive).map((v) => Number(v.price));
  return prices.length ? Math.min(...prices) : null;
}

export function AdminProductsPage() {
  const { products, meta, featured } = useLoaderData() as AdminProductsData;
  const [params] = useSearchParams();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminCatalog', 'productsTitle'));
  const revalidator = useRevalidator();
  const { msg, busy, run } = useAction();

  async function remove(product: AdminProduct) {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteProduct(product.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'deleteProductBlocked'),
    });
    if (ok) revalidator.revalidate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">
          {t('adminCatalog', 'productsTitle')}
        </h1>
        <ButtonLink to={adminPaths.newProduct(locale)}>
          {t('adminCatalog', 'newProduct')}
        </ButtonLink>
      </div>

      <FlashNotice />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <Form
        method="get"
        className="grid gap-3 border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="sm:col-span-2">
          <Label htmlFor="search">{t('adminCatalog', 'search')}</Label>
          <Input
            id="search"
            name="search"
            defaultValue={params.get('search') ?? ''}
            placeholder={t('adminCatalog', 'searchPlaceholder')}
            maxLength={100}
          />
        </div>
        <div>
          <Label htmlFor="isPublished">{t('adminCatalog', 'status')}</Label>
          <Select
            id="isPublished"
            name="isPublished"
            defaultValue={params.get('isPublished') ?? ''}
          >
            <option value="">{t('adminCatalog', 'all')}</option>
            <option value="true">{t('adminCatalog', 'published')}</option>
            <option value="false">{t('adminCatalog', 'draft')}</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="isFeatured">{t('adminCatalog', 'featuredFilter')}</Label>
          <Select id="isFeatured" name="isFeatured" defaultValue={params.get('isFeatured') ?? ''}>
            <option value="">{t('adminCatalog', 'all')}</option>
            <option value="true">{t('adminCatalog', 'featured')}</option>
            <option value="false">{t('adminCatalog', 'notFeatured')}</option>
          </Select>
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit" variant="secondary">
            {t('adminCatalog', 'apply')}
          </Button>
          <Link
            to={adminPaths.products(locale)}
            className="px-2 py-3 text-sm underline-offset-4 hover:underline"
          >
            {t('adminCatalog', 'reset')}
          </Link>
        </div>
      </Form>

      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm text-muted">
        <p aria-live="polite">{t('adminCatalog', 'results', { count: meta.total })}</p>
        {/* The home "Sélection" shows the featured products; at most `max` at once (D-039). */}
        <p>
          {t('adminCatalog', 'featuredSlots', { ...featured })}
          {featured.count >= featured.max && ` · ${t('adminCatalog', 'featuredFull')}`}
        </p>
      </div>

      {products.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noProducts')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'product')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'brand')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'priceFrom')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'stock')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'status')}</th>
                <th className="relative px-4 py-3">
                  <span className="sr-only">{t('admin', 'actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((p) => {
                const from = priceFrom(p);
                const stock = p.variants.reduce((n, v) => n + v.stockQuantity, 0);
                const image = p.images[0];
                return (
                  <tr key={p.id} className="hover:bg-ivory">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="size-12 shrink-0 overflow-hidden bg-ivory">
                          {image && (
                            <img
                              src={cdnImage(image.url, 160)}
                              alt=""
                              className="size-full object-cover"
                              loading="lazy"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="font-medium">{pick(p, 'name', locale)}</span>
                          <span className="block text-xs text-muted">
                            {t('adminCatalog', 'variantsCount', { count: p.variants.length })}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{p.brand?.name ?? t('admin', 'none')}</td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {from === null ? t('admin', 'none') : formatPrice(from, locale)}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">{stock}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        <span
                          className={`size-2 rounded-full ${p.isPublished ? 'bg-success' : 'bg-muted'}`}
                          aria-hidden="true"
                        />
                        {t('adminCatalog', p.isPublished ? 'published' : 'draft')}
                      </span>
                      {p.isFeatured && (
                        <span className="block text-xs text-muted">
                          {t('adminCatalog', 'featured')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-4">
                        <Link
                          to={adminPaths.product(locale, p.id)}
                          className="underline underline-offset-4"
                        >
                          {t('adminCatalog', 'edit')}
                        </Link>
                        <button
                          type="button"
                          onClick={() => remove(p)}
                          disabled={busy}
                          className="text-muted hover:text-danger disabled:opacity-50"
                        >
                          {t('adminCatalog', 'delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={meta} />
    </div>
  );
}

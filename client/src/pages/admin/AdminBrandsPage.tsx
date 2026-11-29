import { Link, useLoaderData, useRevalidator } from 'react-router';
import { ImageOff } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { deleteBrand } from '@/services/admin';
import type { AdminBrand } from '@/types/admin';
import { ButtonLink } from '@/components/ui/Button';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { FlashNotice } from '@/features/admin/AdminFormPage';
import { cdnImage } from '@/lib/image';

export interface AdminBrandsData {
  brands: AdminBrand[];
}

export function AdminBrandsPage() {
  const { brands } = useLoaderData() as AdminBrandsData;
  const revalidator = useRevalidator();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminCatalog', 'brandsTitle'));
  const { msg, busy, run } = useAction();

  async function remove(brand: AdminBrand) {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteBrand(brand.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'brandDeleteBlocked'),
    });
    if (ok) revalidator.revalidate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">
          {t('adminCatalog', 'brandsTitle')}
        </h1>
        <ButtonLink to={adminPaths.newBrand(locale)}>{t('adminCatalog', 'newBrand')}</ButtonLink>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'brandsHint')}</p>

      <FlashNotice />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {brands.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noBrands')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'brand')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'productsTitle')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'status')}</th>
                <th className="relative px-4 py-3">
                  <span className="sr-only">{t('admin', 'actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {brands.map((b) => (
                <tr key={b.id} className="hover:bg-ivory">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex aspect-3/2 w-16 shrink-0 items-center justify-center overflow-hidden border border-line bg-white">
                        {b.imageUrl ? (
                          <img
                            src={cdnImage(b.imageUrl, 160)}
                            alt=""
                            loading="lazy"
                            className="size-full object-contain p-1"
                          />
                        ) : (
                          <ImageOff
                            className="size-4 text-muted"
                            aria-label={t('adminCatalog', 'brandLogoMissing')}
                          />
                        )}
                      </span>
                      <span>
                        <span className="font-medium">{b.name}</span>
                        <span className="block text-xs text-muted">
                          <bdi dir="ltr">{b.slug}</bdi>
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">{b._count.products}</td>
                  <td className="px-4 py-3">
                    {t('adminCatalog', b.isActive ? 'active' : 'inactive')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-4">
                      <Link
                        to={adminPaths.brand(locale, b.id)}
                        className="underline underline-offset-4"
                      >
                        {t('adminCatalog', 'edit')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => remove(b)}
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

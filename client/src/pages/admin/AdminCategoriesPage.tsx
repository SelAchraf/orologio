import { Link, useLoaderData, useRevalidator } from 'react-router';
import { ImageOff } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { deleteCategory } from '@/services/admin';
import type { AdminCategory } from '@/types/admin';
import { ButtonLink } from '@/components/ui/Button';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { FlashNotice } from '@/features/admin/AdminFormPage';
import { cdnImage } from '@/lib/image';

export interface AdminCategoriesData {
  categories: AdminCategory[];
}

export function AdminCategoriesPage() {
  const { categories } = useLoaderData() as AdminCategoriesData;
  const revalidator = useRevalidator();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminCatalog', 'categoriesTitle'));
  const { msg, busy, run } = useAction();

  async function remove(category: AdminCategory) {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteCategory(category.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'categoryDeleteBlocked'),
    });
    if (ok) revalidator.revalidate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">
          {t('adminCatalog', 'categoriesTitle')}
        </h1>
        <ButtonLink to={adminPaths.newCategory(locale)}>
          {t('adminCatalog', 'newCategory')}
        </ButtonLink>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'categoriesHint')}</p>

      <FlashNotice />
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
                <th className="relative px-4 py-3">
                  <span className="sr-only">{t('admin', 'actions')}</span>
                </th>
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
                            src={cdnImage(c.imageUrl, 160)}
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
                        <span className="block text-xs text-muted">
                          <bdi dir="ltr">{c.slug}</bdi>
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
                      <Link
                        to={adminPaths.category(locale, c.id)}
                        className="underline underline-offset-4"
                      >
                        {t('adminCatalog', 'edit')}
                      </Link>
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

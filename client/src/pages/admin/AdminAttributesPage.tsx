import { Link, useLoaderData, useRevalidator } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { deleteAttribute } from '@/services/admin';
import type { AdminAttribute } from '@/types/admin';
import { ButtonLink } from '@/components/ui/Button';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { FlashNotice } from '@/features/admin/AdminFormPage';
import { attributeName, valueLabel } from '@/features/catalog/attribute-labels';

export interface AdminAttributesData {
  attributes: AdminAttribute[];
}

export function AdminAttributesPage() {
  const { attributes } = useLoaderData() as AdminAttributesData;
  const revalidator = useRevalidator();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminCatalog', 'attributesTitle'));
  const { msg, busy, run } = useAction();

  async function remove(attribute: AdminAttribute) {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    const ok = await run(() => deleteAttribute(attribute.id), {
      error: t('admin', 'saveError'),
      conflict: t('adminCatalog', 'attributeDeleteBlocked'),
    });
    if (ok) revalidator.revalidate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">
          {t('adminCatalog', 'attributesTitle')}
        </h1>
        <ButtonLink to={adminPaths.newAttribute(locale)}>
          {t('adminCatalog', 'newAttribute')}
        </ButtonLink>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'attributesHint')}</p>

      <FlashNotice />
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {attributes.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noAttributes')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'attribute')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'valuesTitle')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'type')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'productsTitle')}</th>
                <th className="relative px-4 py-3">
                  <span className="sr-only">{t('admin', 'actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {attributes.map((a) => (
                <tr key={a.id} className="hover:bg-ivory">
                  <td className="px-4 py-3">
                    <span className="font-medium">{attributeName(a, locale)}</span>
                  </td>
                  <td className="max-w-md px-4 py-3">
                    {a.values.length === 0 ? (
                      <span className="text-muted">{t('adminCatalog', 'noValues')}</span>
                    ) : (
                      // Two values, then "…" when there are more; hovering shows the full list.
                      <ul
                        className="flex flex-wrap gap-1.5"
                        title={a.values.map((v) => valueLabel(v, locale)).join(' · ')}
                      >
                        {a.values.slice(0, 2).map((v) => (
                          <li
                            key={v.id}
                            className="border border-line bg-ivory px-2 py-0.5 text-xs whitespace-nowrap text-charcoal"
                          >
                            {valueLabel(v, locale)}
                          </li>
                        ))}
                        {a.values.length > 2 && (
                          <li
                            className="border border-dashed border-line px-2 py-0.5 text-xs text-muted"
                            aria-label={t('adminCatalog', 'moreValues', {
                              count: a.values.length - 2,
                            })}
                          >
                            …
                          </li>
                        )}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {t('adminCatalog', a.allowMultiple ? 'multiSelect' : 'singleSelect')}
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">
                    {a.values.reduce((n, v) => n + v._count.products, 0)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-4">
                      <Link
                        to={adminPaths.attribute(locale, a.id)}
                        className="underline underline-offset-4"
                      >
                        {t('adminCatalog', 'edit')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => remove(a)}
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

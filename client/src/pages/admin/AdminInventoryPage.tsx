import type { FormEvent } from 'react';
import { Form, Link, useLoaderData, useRevalidator, useSearchParams } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { adjustStock } from '@/services/admin';
import type { PageMeta } from '@/types/catalog';
import type { StockMovement, StockRow } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { Pagination } from '@/features/catalog/Pagination';
import { useAction } from '@/features/admin/useAction';
import { text } from '@/features/admin/catalog/form';

export interface AdminInventoryData {
  variants: StockRow[];
  meta: PageMeta;
  movements: StockMovement[];
}

/** Same threshold as the dashboard's low-stock list and the API default. */
const LOW_STOCK = 3;

function StockLine({ row, onChanged }: { row: StockRow; onChanged: () => void }) {
  const { locale } = useLocale();
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();

  async function adjust(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const quantity = Number(text(form, 'quantity'));
    if (!Number.isInteger(quantity) || quantity === 0) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'invalidQuantity') });
      return;
    }
    const note = text(form, 'note');
    const ok = await run(
      () => adjustStock({ variantId: row.id, quantity, ...(note ? { note } : {}) }),
      {
        success: t('adminCatalog', 'adjusted'),
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'negativeStock'),
      },
    );
    if (ok) {
      formEl.reset();
      onChanged();
    }
  }

  const low = row.stockQuantity <= LOW_STOCK;
  return (
    <li className="grid items-center gap-3 py-4 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-4">
        <Link
          to={adminPaths.product(locale, row.product.id)}
          className="font-medium underline-offset-4 hover:underline"
        >
          {pick(row.product, 'name', locale)}
        </Link>
        <span className="block text-sm text-muted">
          {pick(row, 'name', locale)} · <span dir="ltr">{row.sku}</span>
        </span>
        {(!row.product.isPublished || !row.isActive) && (
          <span className="block text-xs text-muted">
            {[
              !row.product.isPublished && t('adminCatalog', 'draft'),
              !row.isActive && t('adminCatalog', 'inactive'),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </div>
      <div className="lg:col-span-2">
        <span className="text-xl font-medium text-forest tabular-nums">{row.stockQuantity}</span>
        {low && <span className="ms-2 text-xs text-warning">{t('adminCatalog', 'lowStock')}</span>}
      </div>
      <form onSubmit={adjust} className="grid gap-2 sm:grid-cols-12 lg:col-span-6">
        <div className="sm:col-span-3">
          <label htmlFor={`qty-${row.id}`} className="sr-only">
            {t('adminCatalog', 'quantity')}
          </label>
          <Input
            id={`qty-${row.id}`}
            name="quantity"
            type="number"
            step={1}
            min={-row.stockQuantity}
            max={1000000}
            dir="ltr"
            placeholder="+/−"
            required
          />
        </div>
        <div className="sm:col-span-6">
          <label htmlFor={`note-${row.id}`} className="sr-only">
            {t('adminCatalog', 'note')}
          </label>
          <Input
            id={`note-${row.id}`}
            name="note"
            maxLength={500}
            placeholder={t('adminCatalog', 'note')}
          />
        </div>
        <div className="sm:col-span-3">
          <Button type="submit" variant="secondary" loading={busy} className="w-full px-4 py-2">
            {t('adminCatalog', 'adjust')}
          </Button>
        </div>
        {msg && (
          <div className="sm:col-span-12">
            <Notice kind={msg.kind}>{msg.text}</Notice>
          </div>
        )}
      </form>
    </li>
  );
}

export function AdminInventoryPage() {
  const { variants, meta, movements } = useLoaderData() as AdminInventoryData;
  const revalidator = useRevalidator();
  const [params] = useSearchParams();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminCatalog', 'inventoryTitle'));
  const productId = params.get('productId');

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-forest sm:text-4xl">
        {t('adminCatalog', 'inventoryTitle')}
      </h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'inventoryHint')}</p>

      <Form method="get" className="grid gap-3 border border-line bg-white p-4 sm:grid-cols-4">
        {productId && <input type="hidden" name="productId" value={productId} />}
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
        <div className="self-end pb-2">
          <Checkbox
            id="lowStock"
            name="lowStock"
            value="true"
            label={t('adminCatalog', 'lowStockOnly', { threshold: LOW_STOCK })}
            defaultChecked={params.get('lowStock') === 'true'}
          />
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit" variant="secondary">
            {t('adminCatalog', 'apply')}
          </Button>
          <Link
            to={adminPaths.inventory(locale)}
            className="px-2 py-3 text-sm underline-offset-4 hover:underline"
          >
            {t('adminCatalog', 'reset')}
          </Link>
        </div>
      </Form>
      {productId && <Notice kind="info">{t('adminCatalog', 'filteredByProduct')}</Notice>}

      {variants.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noVariants')}
        </p>
      ) : (
        <ul className="divide-y divide-line border border-line bg-white px-4">
          {variants.map((row) => (
            <StockLine key={row.id} row={row} onChanged={() => revalidator.revalidate()} />
          ))}
        </ul>
      )}
      <Pagination meta={meta} />

      <section aria-labelledby="movements-title">
        <h2 id="movements-title" className="font-display text-2xl text-forest">
          {t('adminCatalog', 'recentMovements')}
        </h2>
        {movements.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t('adminCatalog', 'noMovements')}</p>
        ) : (
          <div className="mt-3 overflow-x-auto border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="text-xs tracking-wider text-muted uppercase">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 text-start">{t('adminCatalog', 'date')}</th>
                  <th className="px-4 py-3 text-start">{t('adminCatalog', 'product')}</th>
                  <th className="px-4 py-3 text-start">{t('adminCatalog', 'type')}</th>
                  <th className="px-4 py-3 text-end">{t('adminCatalog', 'change')}</th>
                  <th className="px-4 py-3 text-start">{t('adminCatalog', 'noteColumn')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-muted">
                      {formatDateTime(m.createdAt, locale)}
                    </td>
                    <td className="px-4 py-3">
                      {pick(m.variant.product, 'name', locale)}
                      <span className="block text-xs text-muted" dir="ltr">
                        {m.variant.sku}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {m.orderId ? (
                        <Link
                          to={adminPaths.order(locale, m.orderId)}
                          className="underline underline-offset-4"
                        >
                          {t('adminOrder', `movement_${m.type}`)}
                        </Link>
                      ) : (
                        t('adminOrder', `movement_${m.type}`)
                      )}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums" dir="ltr">
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {m.note ?? t('admin', 'none')}
                      {m.createdBy && <span className="block text-xs">{m.createdBy.fullName}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

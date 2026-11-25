import { useEffect, useRef } from 'react';
import { Form, Link, useLoaderData, useSearchParams } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { PageMeta } from '@/types/catalog';
import type { StockMovement } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { Pagination } from '@/features/catalog/Pagination';
import { AdjustPanel } from '@/features/admin/inventory/AdjustPanel';
import { LOW_STOCK, MOVEMENT_DOT, MOVEMENT_TYPES } from '@/features/admin/inventory/movements';
import { cdnImage } from '@/lib/image';

export interface AdminInventoryData {
  movements: StockMovement[];
  meta: PageMeta;
}

/** Stock movements ledger (orders and manual adjustments), with a panel to adjust stock. */
export function AdminInventoryPage() {
  const { movements, meta } = useLoaderData() as AdminInventoryData;
  const [params, setParams] = useSearchParams();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminCatalog', 'inventoryTitle'));
  const productId = params.get('productId');
  const panelOpen = params.get('adjust') === '1';
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);

  function togglePanel() {
    const next = new URLSearchParams(params);
    if (panelOpen) {
      next.delete('adjust');
      closing.current = true;
    } else {
      next.set('adjust', '1');
    }
    setParams(next, { replace: true, preventScrollReset: true });
  }

  // Closing returns focus to the toggle; opening focuses the SKU field (inside the panel).
  useEffect(() => {
    if (!panelOpen && closing.current) {
      closing.current = false;
      toggleRef.current?.focus();
    }
  }, [panelOpen]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">
          {t('adminCatalog', 'inventoryTitle')}
        </h1>
        <Button
          ref={toggleRef}
          type="button"
          onClick={togglePanel}
          aria-expanded={panelOpen}
          aria-controls="adjust-panel"
        >
          {panelOpen ? t('adminCatalog', 'close') : t('adminCatalog', 'adjustStock')}
        </Button>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t('adminCatalog', 'inventoryHint')}</p>

      {panelOpen && <AdjustPanel id="adjust-panel" />}

      <Form method="get" className="grid gap-3 border border-line bg-white p-4 sm:grid-cols-4">
        {productId && <input type="hidden" name="productId" value={productId} />}
        {panelOpen && <input type="hidden" name="adjust" value="1" />}
        <div className="sm:col-span-2">
          <Label htmlFor="search">{t('adminCatalog', 'search')}</Label>
          <Input
            id="search"
            name="search"
            defaultValue={params.get('search') ?? ''}
            placeholder={t('adminCatalog', 'movementsSearchPlaceholder')}
            maxLength={100}
          />
        </div>
        <div>
          <Label htmlFor="type">{t('adminCatalog', 'type')}</Label>
          <Select id="type" name="type" defaultValue={params.get('type') ?? ''}>
            <option value="">{t('adminCatalog', 'all')}</option>
            {MOVEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t('adminOrder', `movement_${type}`)}
              </option>
            ))}
          </Select>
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

      <p className="text-sm text-muted" aria-live="polite">
        {t('adminCatalog', 'movementsResults', { count: meta.total })}
      </p>

      {movements.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminCatalog', 'noMovements')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'product')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'date')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'type')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'change')}</th>
                <th className="px-4 py-3 text-end">{t('adminCatalog', 'currentStock')}</th>
                <th className="px-4 py-3 text-start">{t('adminCatalog', 'noteColumn')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {movements.map((m) => {
                const product = m.variant.product;
                const label = t('adminOrder', `movement_${m.type}`);
                return (
                  <tr key={m.id} className="hover:bg-ivory">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="size-12 shrink-0 overflow-hidden bg-ivory">
                          {product.image && (
                            <img
                              src={cdnImage(product.image.url, 160)}
                              alt=""
                              className="size-full object-cover"
                              loading="lazy"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={adminPaths.product(locale, product.id)}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {pick(product, 'name', locale)}
                          </Link>
                          <span className="block text-xs text-muted">
                            {pick(m.variant, 'name', locale)} ·{' '}
                            <span dir="ltr" className="whitespace-nowrap">
                              {m.variant.sku}
                            </span>
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-muted">
                      {formatDateTime(m.createdAt, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        <span
                          className={`size-2 rounded-full ${MOVEMENT_DOT[m.type]}`}
                          aria-hidden="true"
                        />
                        {m.orderId ? (
                          <Link
                            to={adminPaths.order(locale, m.orderId)}
                            className="underline underline-offset-4"
                          >
                            {label}
                          </Link>
                        ) : (
                          label
                        )}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-end font-medium tabular-nums ${m.quantity > 0 ? 'text-success' : 'text-danger'}`}
                      dir="ltr"
                    >
                      {m.quantity > 0 ? `+${m.quantity}` : `−${Math.abs(m.quantity)}`}
                    </td>
                    <td className="px-4 py-3 text-end whitespace-nowrap tabular-nums">
                      {m.variant.stockQuantity}
                      {m.variant.stockQuantity <= LOW_STOCK && (
                        <span className="block text-xs text-warning">
                          {t('adminCatalog', 'lowStock')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {m.note ?? t('admin', 'none')}
                      {m.createdBy && <span className="block text-xs">{m.createdBy.fullName}</span>}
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

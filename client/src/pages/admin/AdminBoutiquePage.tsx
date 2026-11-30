import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useLoaderData } from 'react-router';
import { Printer, Plus, ScanLine } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice, MONEY_PATTERN } from '@/lib/format';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { normalizeAlgerianPhone } from '@/lib/phone';
import { normalizeBarcode } from '@/lib/barcode';
import { usePageMeta } from '@/hooks/usePageMeta';
import { createBoutiqueSale, searchBoutiqueVariants } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { StoreSettings } from '@/types/catalog';
import type { BoutiqueSale, BoutiqueVariant } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label, RequiredLegend, RequiredMark } from '@/components/ui/Field';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Notice } from '@/components/admin/Notice';
import { QuantityStepper } from '@/components/cart/QuantityStepper';
import { AttachCodePanel, type AttachOption } from '@/features/admin/catalog/AttachCodePanel';
import { cdnImage } from '@/lib/image';

export interface AdminBoutiqueData {
  /** Public store settings: sellers cannot read the admin settings (D-040). */
  settings: StoreSettings;
}

interface Line {
  variant: BoutiqueVariant;
  quantity: number;
}

type Payment = 'CASH' | 'CARD';

const SEARCH_DELAY = 250;

/** Variants offered by the "unknown code" panel: active ones, like the sale search (D-043). */
async function attachOptions(term: string, signal: AbortSignal): Promise<AttachOption[]> {
  const found = await searchBoutiqueVariants(term, signal);
  return found.map((v) => ({
    variantId: v.id,
    productId: v.product.id,
    sku: v.sku,
    nameFr: `${v.product.nameFr} — ${v.nameFr}`,
    nameAr: `${v.product.nameAr} — ${v.nameAr}`,
  }));
}

/**
 * Counter sale (D-034): scan or search, adjust quantities within stock, optional discount and
 * customer, one "Valider la vente". The server re-prices, checks stock and records the sale
 * DELIVERED; this screen only shows display totals.
 */
export function AdminBoutiquePage() {
  const { settings } = useLoaderData() as AdminBoutiqueData;
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminBoutique', 'title'));

  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<BoutiqueVariant[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [lookupMsg, setLookupMsg] = useState<string | null>(null);
  /** A scanned code that matched no SKU or barcode, offered for attaching (D-043). */
  const [unknownCode, setUnknownCode] = useState<string | null>(null);

  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState('');
  const [payment, setPayment] = useState<Payment>('CASH');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One id per sale: a double click or a retry after a network error never records it twice.
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [sale, setSale] = useState<BoutiqueSale | null>(null);

  // Live results while typing; Enter (a barcode scanner's last key) searches at once instead.
  useEffect(() => {
    const term = search.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const handle = setTimeout(() => {
      setSearching(true);
      searchBoutiqueVariants(term, controller.signal)
        .then(setResults)
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, SEARCH_DELAY);
    return () => {
      clearTimeout(handle);
      controller.abort();
    };
  }, [search]);

  const subtotal = lines.reduce((s, l) => s + Number(l.variant.price) * l.quantity, 0);
  const discountText = discount.trim();
  const discountValue = discountText ? Number(discountText) : 0;
  const discountValid =
    !discountText || (MONEY_PATTERN.test(discountText) && discountValue <= subtotal);
  const phoneText = customerPhone.trim();
  const phoneValid = !phoneText || normalizeAlgerianPhone(phoneText) !== null;
  const total = Math.max(0, subtotal - (discountValid ? discountValue : 0));

  function addVariant(variant: BoutiqueVariant) {
    setError(null);
    const existing = lines.find((l) => l.variant.id === variant.id);
    if (existing && existing.quantity >= variant.stockQuantity) {
      setLookupMsg(t('adminBoutique', 'stockMax'));
    } else {
      setLookupMsg(null);
      setLines(
        existing
          ? lines.map((l) => (l === existing ? { ...l, quantity: l.quantity + 1 } : l))
          : [...lines, { variant, quantity: 1 }],
      );
    }
    setSearch('');
    setResults(null);
    searchRef.current?.focus();
  }

  async function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const term = search.trim();
    if (!term) return;
    setSearching(true);
    setUnknownCode(null);
    try {
      const found = await searchBoutiqueVariants(term);
      // Exact SKU or barcode match first (D-043); the server puts them at the top.
      const exact = found.find((v) => v.matchedBy !== 'TEXT');
      const scanned = normalizeBarcode(term);
      if (exact) {
        if (exact.stockQuantity > 0) addVariant(exact);
        else setResults(found);
      } else if (scanned.ok && (found.length === 0 || /^[0-9]+$/.test(scanned.code))) {
        // A code nobody owns yet: offer to attach it, keeping any text results visible.
        setResults(found.length ? found : null);
        setUnknownCode(scanned.code);
      } else if (found.length === 1 && found[0]!.stockQuantity > 0) {
        addVariant(found[0]!);
      } else {
        setResults(found);
        if (found.length === 0) setLookupMsg(t('adminBoutique', 'skuNotFound', { sku: term }));
      }
    } catch {
      setLookupMsg(t('adminBoutique', 'saleError'));
    } finally {
      setSearching(false);
    }
  }

  /** The code now belongs to the chosen variant: find it by that code and add it to the sale. */
  async function onAttached(option: AttachOption) {
    const code = unknownCode;
    setUnknownCode(null);
    if (!code) return;
    try {
      const found = await searchBoutiqueVariants(code);
      const variant = found.find((v) => v.id === option.variantId);
      if (variant && variant.stockQuantity > 0) {
        addVariant(variant);
      } else {
        if (variant) setResults([variant]);
        searchRef.current?.focus();
      }
      setLookupMsg(t('adminCatalog', 'unknownCodeAttached', { code, sku: option.sku }));
    } catch {
      setLookupMsg(t('adminBoutique', 'saleError'));
    }
  }

  function cancelAttach() {
    setUnknownCode(null);
    requestAnimationFrame(() => searchRef.current?.focus());
  }

  function resetSale() {
    setSale(null);
    setLines([]);
    setDiscount('');
    setPayment('CASH');
    setCustomerName('');
    setCustomerPhone('');
    setInternalNote('');
    setShowErrors(false);
    setError(null);
    setLookupMsg(null);
    setUnknownCode(null);
    setRequestId(crypto.randomUUID());
    requestAnimationFrame(() => searchRef.current?.focus());
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setShowErrors(true);
    setError(null);
    if (lines.length === 0) {
      setError(t('adminBoutique', 'noLines'));
      return;
    }
    if (!discountValid || !phoneValid) return;
    setBusy(true);
    try {
      const recorded = await createBoutiqueSale({
        clientRequestId: requestId,
        lines: lines.map((l) => ({ variantId: l.variant.id, quantity: l.quantity })),
        paymentMethod: payment,
        ...(discountText ? { discount: discountText } : {}),
        ...(customerName.trim() ? { customerName: customerName.trim() } : {}),
        ...(phoneText ? { customerPhone: phoneText } : {}),
        ...(internalNote.trim() ? { internalNote: internalNote.trim() } : {}),
      });
      setSale(recorded);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : null;
      if (code === 'INSUFFICIENT_STOCK') {
        const skus = (err as ApiError).details as { sku?: string; variantId: string }[] | undefined;
        const names =
          skus?.map(
            (d) => d.sku ?? lines.find((l) => l.variant.id === d.variantId)?.variant.sku ?? '',
          ) ?? [];
        setError(t('adminBoutique', 'stockError', { skus: names.join(', ') }));
      } else if (code === 'ITEMS_UNAVAILABLE') {
        setError(t('adminBoutique', 'unavailableError'));
      } else if (code === 'INVALID_DISCOUNT') {
        setError(t('adminBoutique', 'discountError'));
      } else {
        setError(t('adminBoutique', 'saleError'));
      }
      // A business rejection means nothing was recorded: the corrected sale gets a fresh id.
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        setRequestId(crypto.randomUUID());
      }
    } finally {
      setBusy(false);
    }
  }

  if (sale) {
    return (
      <SaleDone
        sale={sale}
        settings={settings}
        onNewSale={resetSale}
        orderHref={adminPaths.order(locale, sale.id)}
      />
    );
  }

  const variantLabel = (v: BoutiqueVariant) =>
    `${pick(v.product, 'name', locale)} — ${pick(v, 'name', locale)}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-display-3 text-forest">{t('adminBoutique', 'title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">{t('adminBoutique', 'hint')}</p>
      </div>

      <form
        onSubmit={onSubmit}
        noValidate
        className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
      >
        <section className="space-y-4">
          <div className="border border-line bg-white p-5">
            <Label htmlFor="boutique-search">{t('adminBoutique', 'search')}</Label>
            <div className="relative">
              <ScanLine
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                ref={searchRef}
                id="boutique-search"
                type="search"
                autoFocus
                autoComplete="off"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLookupMsg(null);
                  setUnknownCode(null);
                }}
                onKeyDown={onSearchKey}
                placeholder={t('adminBoutique', 'searchPlaceholder')}
                aria-describedby="boutique-search-hint"
                className="ps-9"
              />
            </div>
            <p id="boutique-search-hint" className="mt-1.5 text-xs text-muted">
              {t('adminBoutique', 'searchHint')}
            </p>
            <div aria-live="polite">
              {lookupMsg && <p className="mt-2 text-sm text-warning">{lookupMsg}</p>}
              {searching && (
                <p className="mt-2 text-sm text-muted">{t('adminBoutique', 'searching')}</p>
              )}
            </div>
            {unknownCode && (
              <AttachCodePanel
                key={unknownCode}
                code={unknownCode}
                search={attachOptions}
                onAttached={onAttached}
                onCancel={cancelAttach}
              />
            )}
            {results && search.trim().length >= 2 && (
              <ul className="mt-3 divide-y divide-line border border-line text-sm">
                {results.length === 0 && (
                  <li className="px-3 py-3 text-muted">{t('adminBoutique', 'noResults')}</li>
                )}
                {results.map((v) => {
                  const inSale = lines.find((l) => l.variant.id === v.id)?.quantity ?? 0;
                  const soldOut = v.stockQuantity - inSale <= 0;
                  return (
                    <li key={v.id} className="flex items-center gap-3 px-3 py-2">
                      <Thumb url={v.product.imageUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{variantLabel(v)}</span>
                        <span className="block text-xs text-muted">
                          {v.product.brand && <>{v.product.brand} · </>}
                          <span dir="ltr">{v.sku}</span> · {formatPrice(v.price, locale)} ·{' '}
                          <span className={v.stockQuantity > 0 ? '' : 'text-danger'}>
                            {v.stockQuantity > 0
                              ? t('adminBoutique', 'stock', { count: v.stockQuantity })
                              : t('adminBoutique', 'outOfStock')}
                          </span>
                        </span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        className="shrink-0 px-3"
                        disabled={soldOut}
                        onClick={() => addVariant(v)}
                        aria-label={`${t('adminBoutique', 'add')} ${variantLabel(v)}`}
                      >
                        <Plus className="size-4" aria-hidden="true" />
                        {t('adminBoutique', 'add')}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border border-line bg-white p-5">
            <h2 className="text-sm font-semibold text-forest">{t('adminBoutique', 'lines')}</h2>
            {lines.length === 0 ? (
              <p className="mt-3 border border-dashed border-line p-6 text-center text-sm text-muted">
                {t('adminBoutique', 'noLines')}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {lines.map((l) => (
                  <li
                    key={l.variant.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3"
                  >
                    <span className="row-span-2 self-start">
                      <Thumb url={l.variant.product.imageUrl} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium">{variantLabel(l.variant)}</span>
                      <span className="block text-xs text-muted">
                        <span dir="ltr">{l.variant.sku}</span> ·{' '}
                        {formatPrice(l.variant.price, locale)} ·{' '}
                        {t('adminBoutique', 'stock', { count: l.variant.stockQuantity })}
                      </span>
                    </span>
                    <span className="text-end font-medium tabular-nums">
                      {formatPrice(Number(l.variant.price) * l.quantity, locale)}
                    </span>
                    <span className="col-span-2 flex items-center justify-between gap-3">
                      <QuantityStepper
                        id={`qty-${l.variant.id}`}
                        value={l.quantity}
                        max={l.variant.stockQuantity}
                        label={l.variant.sku}
                        onChange={(quantity) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.variant.id === l.variant.id ? { ...x, quantity } : x,
                            ),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="min-h-11 px-1 text-sm text-muted hover:text-danger"
                        onClick={() =>
                          setLines((prev) => prev.filter((x) => x.variant.id !== l.variant.id))
                        }
                      >
                        {t('adminBoutique', 'remove')}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="space-y-4">
          <RequiredLegend />
          <div className="border border-line bg-white p-5">
            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-forest">
                {t('adminBoutique', 'payment')}
                <RequiredMark />
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {(['CASH', 'CARD'] as const).map((method) => (
                  <label
                    key={method}
                    className={`flex min-h-11 cursor-pointer items-center justify-center border px-3 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-forest ${
                      payment === method
                        ? 'border-forest bg-forest text-ivory'
                        : 'border-line text-charcoal hover:border-forest'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method}
                      required
                      checked={payment === method}
                      onChange={() => setPayment(method)}
                      className="sr-only"
                    />
                    {t('paymentMethod', method)}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="space-y-3 border border-line bg-white p-5">
            <div>
              <Label htmlFor="discount">{t('adminBoutique', 'discount')}</Label>
              <Input
                id="discount"
                inputMode="decimal"
                dir="ltr"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="0"
                aria-invalid={showErrors && !discountValid}
                aria-describedby="discount-hint"
              />
              <p
                id="discount-hint"
                className={`mt-1 text-xs ${showErrors && !discountValid ? 'text-danger' : 'text-muted'}`}
              >
                {showErrors && !discountValid
                  ? t('adminBoutique', 'discountInvalid')
                  : t('adminBoutique', 'discountHint')}
              </p>
            </div>
          </div>

          <div className="border border-line bg-white p-5">
            <fieldset className="space-y-3">
              <legend className="mb-3 text-sm font-semibold text-forest">
                {t('adminBoutique', 'customer')}
              </legend>
              <div>
                <Label htmlFor="customerName">{t('adminBoutique', 'customerName')}</Label>
                <Input
                  id="customerName"
                  value={customerName}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="customerPhone">{t('adminBoutique', 'customerPhone')}</Label>
                <PhoneInput
                  id="customerPhone"
                  value={customerPhone}
                  autoComplete="off"
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  aria-invalid={showErrors && !phoneValid}
                  aria-describedby={showErrors && !phoneValid ? 'phone-error' : undefined}
                />
                {showErrors && !phoneValid && (
                  <p id="phone-error" className="mt-1 text-sm text-danger">
                    {t('adminBoutique', 'phoneInvalid')}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="internalNote">{t('adminBoutique', 'internalNote')}</Label>
                <Input
                  id="internalNote"
                  value={internalNote}
                  maxLength={1000}
                  onChange={(e) => setInternalNote(e.target.value)}
                />
              </div>
            </fieldset>
          </div>

          <dl className="space-y-1.5 border border-line bg-white p-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('adminBoutique', 'subtotal')}</dt>
              <dd className="tabular-nums">{formatPrice(subtotal, locale)}</dd>
            </div>
            {discountValid && discountValue > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">{t('adminOrder', 'discount')}</dt>
                <dd className="tabular-nums">− {formatPrice(discountValue, locale)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-line pt-2">
              <dt className="font-medium">{t('adminBoutique', 'total')}</dt>
              <dd className="font-display text-2xl text-forest tabular-nums">
                {formatPrice(total, locale)}
              </dd>
            </div>
          </dl>
          <div aria-live="assertive">{error && <Notice kind="error">{error}</Notice>}</div>
          <Button type="submit" className="w-full" loading={busy} disabled={lines.length === 0}>
            {busy ? t('adminBoutique', 'submitting') : t('adminBoutique', 'submit')}
          </Button>
        </section>
      </form>
    </div>
  );
}

function Thumb({ url }: { url: string | null }) {
  return (
    <span className="block size-11 shrink-0 overflow-hidden bg-ivory">
      {url && (
        <img src={cdnImage(url, 160)} alt="" className="size-full object-cover" loading="lazy" />
      )}
    </span>
  );
}

/** Confirmation after "Valider la vente", with the printable receipt (print CSS: `.print-receipt`). */
function SaleDone({
  sale,
  settings,
  onNewSale,
  orderHref,
}: {
  sale: BoutiqueSale;
  settings: StoreSettings;
  onNewSale: () => void;
  orderHref: string;
}) {
  const { locale } = useLocale();
  const t = useT();
  const newSaleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => newSaleRef.current?.focus(), []);

  const address = pick(settings, 'address', locale);
  const phone = settings.contactPhone ?? settings.whatsappNumber;
  const discount = Number(sale.discount);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div role="status">
          <h1 className="font-display text-display-3 text-forest">{t('adminBoutique', 'done')}</h1>
          <p className="mt-1 text-sm text-muted">
            <bdi dir="ltr">{sale.orderNumber}</bdi>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="secondary" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden="true" />
            {t('adminBoutique', 'print')}
          </Button>
          <Button ref={newSaleRef} type="button" onClick={onNewSale}>
            <Plus className="size-4" aria-hidden="true" />
            {t('adminBoutique', 'newSale')}
          </Button>
        </div>
      </div>

      <article className="print-receipt max-w-md border border-line bg-white p-6 text-sm">
        <header className="border-b border-dashed border-line pb-4 text-center">
          <p className="font-display text-xl tracking-[0.2em] text-forest">
            {pick(settings, 'storeName', locale)}
          </p>
          {address && <p className="mt-1 whitespace-pre-line text-muted">{address}</p>}
          {phone && (
            <p className="text-muted" dir="ltr">
              {phone}
            </p>
          )}
        </header>

        <div className="flex flex-wrap justify-between gap-2 py-3 text-xs text-muted">
          <span>{t('adminBoutique', 'receiptNumber', { number: sale.orderNumber })}</span>
          <span>{formatDateTime(sale.deliveredAt ?? sale.createdAt, locale)}</span>
        </div>

        <table className="w-full">
          <caption className="sr-only">{t('adminBoutique', 'receipt')}</caption>
          <tbody className="divide-y divide-dashed divide-line">
            {sale.items.map((it) => (
              <tr key={it.sku}>
                <td className="py-2 pe-2 align-top">
                  {pick(it, 'productName', locale)}
                  <span className="block text-xs text-muted">
                    {pick(it, 'variantName', locale)} · <span dir="ltr">{it.sku}</span>
                  </span>
                  <span className="block text-xs text-muted tabular-nums">
                    {it.quantity} × {formatPrice(it.unitPrice, locale)}
                  </span>
                </td>
                <td className="py-2 text-end align-top tabular-nums">
                  {formatPrice(it.lineTotal, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-2 space-y-1 border-t border-dashed border-line pt-3">
          <div className="flex justify-between">
            <dt className="text-muted">{t('adminBoutique', 'subtotal')}</dt>
            <dd className="tabular-nums">{formatPrice(sale.subtotal, locale)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted">{t('adminOrder', 'discount')}</dt>
              <dd className="tabular-nums">− {formatPrice(sale.discount, locale)}</dd>
            </div>
          )}
          <div className="flex justify-between text-base font-semibold">
            <dt>{t('adminOrder', 'total')}</dt>
            <dd className="tabular-nums">{formatPrice(sale.total, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">{t('adminBoutique', 'payment')}</dt>
            <dd>{t('paymentMethod', sale.paymentMethod)}</dd>
          </div>
        </dl>

        <footer className="mt-4 border-t border-dashed border-line pt-3 text-center text-xs text-muted">
          {sale.createdBy && (
            <p>{t('adminBoutique', 'seller', { name: sale.createdBy.fullName })}</p>
          )}
          <p className="mt-1">{t('adminBoutique', 'thanks')}</p>
        </footer>
      </article>

      <Link
        to={orderHref}
        className="inline-block text-sm underline underline-offset-4 print:hidden"
      >
        {t('adminBoutique', 'viewOrder')}
      </Link>
    </div>
  );
}

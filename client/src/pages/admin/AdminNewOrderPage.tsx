import { useEffect, useState, type FormEvent } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { createManualOrder, searchAdminProducts } from '@/services/admin';
import { ApiError } from '@/services/api';
import {
  validateCheckout,
  type CheckoutErrors,
  type CheckoutField,
} from '@/features/checkout/schema';
import type { AdminProductRow } from '@/types/admin';
import type { DeliveryRate, DeliveryType } from '@/types/order';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { QuantityStepper } from '@/components/cart/QuantityStepper';

export interface AdminNewOrderData {
  rates: DeliveryRate[];
}

interface Line {
  variantId: string;
  productName: { nameAr: string; nameFr: string };
  variantName: { nameAr: string; nameFr: string };
  sku: string;
  price: string;
  stock: number;
  quantity: number;
}

export function AdminNewOrderPage() {
  const { rates } = useLoaderData() as AdminNewOrderData;
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  usePageMeta(t('adminNewOrder', 'title'));

  const [search, setSearch] = useState('');
  const [results, setResults] = useState<AdminProductRow[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [wilayaCode, setWilayaCode] = useState<number | ''>('');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('HOME');
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = search.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const handle = setTimeout(() => {
      searchAdminProducts(term, controller.signal)
        .then(setResults)
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(handle);
      controller.abort();
    };
  }, [search]);

  const rate = rates.find((r) => r.wilayaCode === wilayaCode);
  const stopDeskAvailable = rate?.stopDeskFee != null;
  const effectiveType: DeliveryType = stopDeskAvailable ? deliveryType : 'HOME';
  const subtotal = lines.reduce((s, l) => s + Number(l.price) * l.quantity, 0);
  const fee = rate ? Number(effectiveType === 'HOME' ? rate.homeFee : rate.stopDeskFee) : null;

  function addLine(product: AdminProductRow, variant: AdminProductRow['variants'][number]) {
    setLines((prev) => {
      if (prev.some((l) => l.variantId === variant.id)) return prev;
      return [
        ...prev,
        {
          variantId: variant.id,
          productName: { nameAr: product.nameAr, nameFr: product.nameFr },
          variantName: { nameAr: variant.nameAr, nameFr: variant.nameFr },
          sku: variant.sku,
          price: variant.price,
          stock: variant.stockQuantity,
          quantity: 1,
        },
      ];
    });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const { values, errors: fieldErrors } = validateCheckout(Object.fromEntries(form));
    setErrors(fieldErrors);
    if (lines.length === 0) {
      setError(t('adminNewOrder', 'noLines'));
      return;
    }
    if (!values) return;
    setBusy(true);
    try {
      const internalNote = String(form.get('internalNote') ?? '').trim();
      const order = await createManualOrder({
        items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        customer: {
          fullName: values.fullName,
          phone: values.phone,
          commune: values.commune,
          address: values.address,
          ...(values.note ? { note: values.note } : {}),
        },
        delivery: { wilayaCode: values.wilayaCode, deliveryType: values.deliveryType },
        ...(internalNote ? { internalNote } : {}),
      });
      navigate(adminPaths.order(locale, order.id));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? `${t('adminNewOrder', 'createError')} ${err.message}`
          : t('adminNewOrder', 'createError'),
      );
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (field: CheckoutField) =>
    errors[field] ? (
      <p className="mt-1 text-sm text-danger">{t('checkout', errors[field] as 'required')}</p>
    ) : null;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-forest sm:text-4xl">
        {t('adminNewOrder', 'title')}
      </h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminNewOrder', 'hint')}</p>

      <form onSubmit={onSubmit} noValidate className="grid gap-8 lg:grid-cols-5">
        <section className="space-y-4 lg:col-span-3">
          <div className="border border-line bg-white p-5">
            <Label htmlFor="product-search">{t('adminNewOrder', 'searchProduct')}</Label>
            <Input
              id="product-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('adminNewOrder', 'searchPlaceholder')}
            />
            {search.trim().length >= 2 && (
              <ul
                className="mt-3 divide-y divide-line border border-line text-sm"
                aria-live="polite"
              >
                {results.length === 0 && (
                  <li className="px-3 py-2 text-muted">{t('adminNewOrder', 'noResults')}</li>
                )}
                {results.flatMap((p) =>
                  p.variants
                    .filter((v) => v.isActive)
                    .map((v) => (
                      <li key={v.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="min-w-0">
                          <span className="block truncate">
                            {pick(p, 'name', locale)} — {pick(v, 'name', locale)}
                          </span>
                          <span className="block text-xs text-muted">
                            <span dir="ltr">{v.sku}</span> · {formatPrice(v.price, locale)} ·{' '}
                            {t('adminNewOrder', 'stockLeft', { count: v.stockQuantity })}
                          </span>
                        </span>
                        <Button type="button" variant="ghost" onClick={() => addLine(p, v)}>
                          {t('adminNewOrder', 'add')}
                        </Button>
                      </li>
                    )),
                )}
              </ul>
            )}
          </div>

          <div className="border border-line bg-white p-5">
            <h2 className="text-xs font-medium tracking-widest text-muted uppercase">
              {t('adminNewOrder', 'lines')}
            </h2>
            {lines.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t('adminNewOrder', 'noLines')}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {lines.map((l) => (
                  <li
                    key={l.variantId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block">
                        {pick(l.productName, 'name', locale)} —{' '}
                        {pick(l.variantName, 'name', locale)}
                      </span>
                      <span className="block text-xs text-muted">
                        <span dir="ltr">{l.sku}</span> · {formatPrice(l.price, locale)} ·{' '}
                        {t('adminNewOrder', 'stockLeft', { count: l.stock })}
                      </span>
                    </span>
                    <QuantityStepper
                      id={`qty-${l.variantId}`}
                      value={l.quantity}
                      max={20}
                      label={l.sku}
                      onChange={(quantity) =>
                        setLines((prev) =>
                          prev.map((x) => (x.variantId === l.variantId ? { ...x, quantity } : x)),
                        )
                      }
                    />
                    <span className="w-24 text-end tabular-nums">
                      {formatPrice(Number(l.price) * l.quantity, locale)}
                    </span>
                    <button
                      type="button"
                      className="text-sm text-muted hover:text-danger"
                      onClick={() =>
                        setLines((prev) => prev.filter((x) => x.variantId !== l.variantId))
                      }
                    >
                      {t('adminNewOrder', 'remove')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="space-y-4 lg:col-span-2">
          <div className="space-y-3 border border-line bg-white p-5">
            <div>
              <Label htmlFor="fullName">{t('checkout', 'fullName')}</Label>
              <Input id="fullName" name="fullName" required />
              {fieldError('fullName')}
            </div>
            <div>
              <Label htmlFor="phone">{t('checkout', 'phone')}</Label>
              <Input id="phone" name="phone" type="tel" dir="ltr" required />
              {fieldError('phone')}
            </div>
            <div>
              <Label htmlFor="wilayaCode">{t('checkout', 'wilaya')}</Label>
              <Select
                id="wilayaCode"
                name="wilayaCode"
                value={wilayaCode}
                onChange={(e) => setWilayaCode(e.target.value ? Number(e.target.value) : '')}
                required
              >
                <option value="">{t('checkout', 'selectWilaya')}</option>
                {rates.map((r) => (
                  <option key={r.wilayaCode} value={r.wilayaCode}>
                    {String(r.wilayaCode).padStart(2, '0')} — {pick(r, 'name', locale)}
                  </option>
                ))}
              </Select>
              {fieldError('wilayaCode')}
            </div>
            <div>
              <Label htmlFor="deliveryType">{t('checkout', 'deliveryType')}</Label>
              <Select
                id="deliveryType"
                name="deliveryType"
                value={effectiveType}
                onChange={(e) => setDeliveryType(e.target.value as DeliveryType)}
              >
                <option value="HOME">{t('deliveryType', 'HOME')}</option>
                {stopDeskAvailable && (
                  <option value="STOP_DESK">{t('deliveryType', 'STOP_DESK')}</option>
                )}
              </Select>
            </div>
            <div>
              <Label htmlFor="commune">{t('checkout', 'commune')}</Label>
              <Input id="commune" name="commune" required />
              {fieldError('commune')}
            </div>
            <div>
              <Label htmlFor="address">{t('checkout', 'address')}</Label>
              <Input id="address" name="address" required />
              {fieldError('address')}
            </div>
            <div>
              <Label htmlFor="note">{t('checkout', 'note')}</Label>
              <Input id="note" name="note" maxLength={500} />
            </div>
            <div>
              <Label htmlFor="internalNote">{t('adminNewOrder', 'internalNote')}</Label>
              <Input id="internalNote" name="internalNote" maxLength={1000} />
            </div>
          </div>

          <dl className="space-y-1 border border-line bg-white p-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('adminOrder', 'subtotal')}</dt>
              <dd className="tabular-nums">{formatPrice(subtotal, locale)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">{t('adminOrder', 'deliveryFee')}</dt>
              <dd className="tabular-nums">{fee === null ? '—' : formatPrice(fee, locale)}</dd>
            </div>
            <div className="flex justify-between font-medium">
              <dt>{t('adminOrder', 'total')}</dt>
              <dd className="tabular-nums">
                {fee === null ? '—' : formatPrice(subtotal + fee, locale)}
              </dd>
            </div>
          </dl>
          {error && <Notice kind="error">{error}</Notice>}
          <Button type="submit" className="w-full" loading={busy}>
            {busy ? t('adminNewOrder', 'creating') : t('adminNewOrder', 'create')}
          </Button>
        </section>
      </form>
    </div>
  );
}

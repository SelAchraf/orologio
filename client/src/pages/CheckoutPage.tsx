import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLoaderData, useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useCart } from '@/features/cart/useCart';
import { hasBlockingIssue } from '@/features/cart/cart';
import {
  validateCheckout,
  type CheckoutErrors,
  type CheckoutField,
} from '@/features/checkout/schema';
import { createOrder, fetchCommunes, quoteOrder } from '@/services/orders';
import { ApiError } from '@/services/api';
import type { Commune, DeliveryRate, DeliveryType, Quote } from '@/types/order';
import { Container } from '@/components/ui/Container';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/States';
import { Input, Label, RequiredMark, Select, Textarea } from '@/components/ui/Field';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { storeLastOrder } from '@/features/checkout/last-order';

export interface CheckoutData {
  rates: DeliveryRate[];
}

const REQUEST_ID_KEY = 'orologio:checkout-request';

/** One id per checkout attempt so a retried submission never creates a second order. */
function checkoutRequestId() {
  try {
    const stored = sessionStorage.getItem(REQUEST_ID_KEY);
    if (stored) return stored;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem(REQUEST_ID_KEY, fresh);
    return fresh;
  } catch {
    return crypto.randomUUID();
  }
}

function clearCheckoutRequestId() {
  try {
    sessionStorage.removeItem(REQUEST_ID_KEY);
  } catch {
    /* ignore */
  }
}

export function CheckoutPage() {
  const { rates } = useLoaderData() as CheckoutData;
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const { items, dispatch } = useCart();
  usePageMeta(t('checkout', 'title'));

  const [wilayaCode, setWilayaCode] = useState<number | null>(null);
  // The commune list of the chosen wilaya (D-051), keyed by wilaya and attempt so a stale answer is ignored.
  const [communeCode, setCommuneCode] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [communeResult, setCommuneResult] = useState<{
    key: string;
    communes: Commune[] | null;
  } | null>(null);
  const [address, setAddress] = useState('');
  const reduceMotion = useReducedMotion();
  const [chosenDeliveryType, setDeliveryType] = useState<DeliveryType>('HOME');
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const requestId = useRef<string>(checkoutRequestId());

  const rate = rates.find((r) => r.wilayaCode === wilayaCode) ?? null;
  const stopDeskAvailable = rate?.stopDeskFee !== null && rate?.stopDeskFee !== undefined;
  // Stop desk silently falls back to home delivery when the chosen wilaya has no stop-desk fee.
  const deliveryType: DeliveryType = stopDeskAvailable ? chosenDeliveryType : 'HOME';

  const communeKey = wilayaCode ? `${wilayaCode}:${attempt}` : null;
  useEffect(() => {
    if (!communeKey) return;
    let current = true;
    fetchCommunes(Number(communeKey.split(':')[0]))
      .then((communes) => current && setCommuneResult({ key: communeKey, communes }))
      .catch(() => current && setCommuneResult({ key: communeKey, communes: null }));
    return () => {
      current = false;
    };
  }, [communeKey]);
  const communeStatus: 'idle' | 'loading' | 'error' | 'ready' = !communeKey
    ? 'idle'
    : communeResult?.key !== communeKey
      ? 'loading'
      : communeResult.communes
        ? 'ready'
        : 'error';
  const communes = useMemo(() => {
    const list = communeStatus === 'ready' ? (communeResult?.communes ?? []) : [];
    return [...list].sort((a, b) =>
      pick(a, 'name', locale).localeCompare(pick(b, 'name', locale), locale),
    );
  }, [communeStatus, communeResult, locale]);
  const communeCodes = useMemo(() => new Set(communes.map((c) => c.code)), [communes]);

  const orderable = useMemo(() => items.filter((i) => i.issue !== 'UNAVAILABLE'), [items]);
  const lineItems = useMemo(
    () => orderable.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    [orderable],
  );
  const blocked = hasBlockingIssue(items);

  // Server-side summary: subtotal, delivery fee, and total (AGENTS: never computed only in the browser).
  // The effect depends on a string key so that applying the quote (which produces a new items array)
  // does not re-trigger it unless lines, quantities, or delivery actually changed.
  const quoteKey = JSON.stringify({ lineItems, wilayaCode, deliveryType });
  useEffect(() => {
    const input = JSON.parse(quoteKey) as {
      lineItems: typeof lineItems;
      wilayaCode: number | null;
      deliveryType: DeliveryType;
    };
    if (input.lineItems.length === 0) return;
    const controller = new AbortController();
    const delivery = input.wilayaCode
      ? { wilayaCode: input.wilayaCode, deliveryType: input.deliveryType }
      : null;
    quoteOrder(input.lineItems, delivery, controller.signal)
      .then((q) => {
        setQuote(q);
        dispatch({ type: 'applyQuote', quote: q });
      })
      .catch(() => setQuote(null));
    return () => controller.abort();
  }, [quoteKey, dispatch]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    const form = new FormData(event.currentTarget);
    const { values, errors: fieldErrors } = validateCheckout(
      Object.fromEntries(form),
      communeCodes,
    );
    setErrors(fieldErrors);
    if (!values) {
      const first = Object.keys(fieldErrors)[0];
      if (first) document.getElementById(first)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const order = await createOrder({
        clientRequestId: requestId.current,
        items: lineItems,
        customer: {
          fullName: values.fullName,
          phone: values.phone,
          communeCode: values.communeCode,
          ...(values.deliveryType === 'HOME' && values.address ? { address: values.address } : {}),
          ...(values.note ? { note: values.note } : {}),
        },
        delivery: { wilayaCode: values.wilayaCode, deliveryType: values.deliveryType },
      });
      storeLastOrder({
        order,
        wilayaNameAr: rate?.nameAr ?? order.wilayaName,
        wilayaNameFr: rate?.nameFr ?? order.wilayaName,
        communeNameAr: communes.find((c) => c.code === values.communeCode)?.nameAr,
        communeNameFr: communes.find((c) => c.code === values.communeCode)?.nameFr,
      });
      clearCheckoutRequestId();
      dispatch({ type: 'clear' });
      navigate(paths.order(locale, order.orderNumber), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Availability changed between quote and submit: refresh the cart and let the customer review.
        const fresh = await quoteOrder(lineItems, null).catch(() => null);
        if (fresh) dispatch({ type: 'applyQuote', quote: fresh });
        setSubmitError(t('checkout', 'errorItems'));
      } else if (err instanceof ApiError && err.status === 429) {
        setSubmitError(t('checkout', 'errorRateLimited'));
      } else if (err instanceof ApiError && err.status === 400) {
        const details = Array.isArray(err.details)
          ? (err.details as { path: string; message: string }[])
          : [];
        const serverErrors: CheckoutErrors = {};
        for (const d of details) {
          const field = d.path.replace(/^(customer|delivery)\./, '') as CheckoutField;
          serverErrors[field] =
            field === 'phone'
              ? 'phoneInvalid'
              : field === 'communeCode'
                ? 'communeRequired'
                : 'required';
        }
        setErrors(serverErrors);
        setSubmitError(t('checkout', 'errorGeneric'));
      } else {
        setSubmitError(t('checkout', 'errorGeneric'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const fieldError = (field: CheckoutField) =>
    errors[field] ? (
      <p id={`${field}-error`} className="mt-1.5 text-sm text-danger">
        {t('checkout', errors[field] as 'required')}
      </p>
    ) : null;
  const describedBy = (field: CheckoutField, hint?: string) =>
    [errors[field] ? `${field}-error` : null, hint ?? null].filter(Boolean).join(' ') || undefined;

  if (items.length === 0 || blocked) {
    return (
      <Container className="pt-page">
        <h1 className="font-display text-display-2 text-forest">{t('checkout', 'title')}</h1>
        <div className="mt-10">
          <EmptyState title={blocked ? t('checkout', 'fixCart') : t('checkout', 'emptyCart')}>
            <ButtonLink to={blocked ? paths.cart(locale) : paths.shop(locale)} variant="secondary">
              {blocked ? t('checkout', 'backToCart') : t('cart', 'continueShopping')}
            </ButtonLink>
          </EmptyState>
        </div>
      </Container>
    );
  }

  return (
    <Container className="pt-page">
      <Link
        to={paths.cart(locale)}
        className="group inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors hover:text-forest"
      >
        <ArrowLeft
          className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5 motion-reduce:transform-none rtl:-scale-x-100 rtl:group-hover:translate-x-0.5"
          aria-hidden="true"
        />
        {t('checkout', 'backToCart')}
      </Link>
      <h1 className="mt-2 font-display text-display-2 text-forest">{t('checkout', 'title')}</h1>

      {rates.length === 0 && (
        <p className="mt-6 border border-warning/40 bg-white p-4 text-sm text-warning" role="alert">
          {t('checkout', 'noRates')}
        </p>
      )}

      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16"
      >
        <div className="space-y-10 lg:col-span-7">
          <fieldset className="min-w-0 space-y-5">
            <legend className="mb-5 w-full border-b border-line pb-3 font-display text-display-4 text-forest">
              {t('checkout', 'contact')}
            </legend>
            <div>
              <Label htmlFor="fullName" required>
                {t('checkout', 'fullName')}
              </Label>
              <Input
                id="fullName"
                name="fullName"
                autoComplete="name"
                required
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={describedBy('fullName')}
              />
              {fieldError('fullName')}
            </div>
            <div>
              <Label htmlFor="phone" required>
                {t('checkout', 'phone')}
              </Label>
              <PhoneInput
                id="phone"
                name="phone"
                autoComplete="tel"
                required
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={describedBy('phone', 'phone-hint')}
              />
              <p id="phone-hint" className="mt-1 text-xs text-muted">
                {t('checkout', 'phoneHint')}
              </p>
              {fieldError('phone')}
            </div>
          </fieldset>

          <fieldset className="min-w-0 space-y-5">
            <legend className="mb-5 w-full border-b border-line pb-3 font-display text-display-4 text-forest">
              {t('checkout', 'delivery')}
            </legend>
            <div>
              <Label htmlFor="wilayaCode" required>
                {t('checkout', 'wilaya')}
              </Label>
              <Select
                id="wilayaCode"
                name="wilayaCode"
                required
                value={wilayaCode ?? ''}
                onChange={(e) => {
                  setWilayaCode(e.target.value ? Number(e.target.value) : null);
                  // A commune belongs to one wilaya: a new wilaya starts the choice again (D-051).
                  setCommuneCode('');
                }}
                aria-invalid={Boolean(errors.wilayaCode)}
                aria-describedby={describedBy('wilayaCode')}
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

            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-medium text-charcoal">
                {t('checkout', 'deliveryType')}
                <RequiredMark />
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(['HOME', 'STOP_DESK'] as const).map((type) => {
                  const fee = type === 'HOME' ? rate?.homeFee : rate?.stopDeskFee;
                  const disabled = type === 'STOP_DESK' && !stopDeskAvailable;
                  return (
                    <label
                      key={type}
                      className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 border px-4 py-3 text-sm transition-colors ${
                        deliveryType === type ? 'border-forest bg-white' : 'border-line'
                      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="deliveryType"
                          value={type}
                          required
                          checked={deliveryType === type}
                          disabled={disabled}
                          onChange={() => setDeliveryType(type)}
                          className="accent-forest"
                        />
                        {t('checkout', type === 'HOME' ? 'home' : 'stopDesk')}
                      </span>
                      {fee !== null && fee !== undefined && (
                        <span className="text-muted tabular-nums">{formatPrice(fee, locale)}</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <Label htmlFor="communeCode" required>
                {t('checkout', 'commune')}
              </Label>
              <Select
                id="communeCode"
                name="communeCode"
                required
                value={communeCode}
                onChange={(e) => setCommuneCode(e.target.value)}
                disabled={communeStatus !== 'ready'}
                aria-invalid={Boolean(errors.communeCode)}
                aria-describedby={describedBy(
                  'communeCode',
                  communeStatus === 'ready' ? undefined : 'communeCode-hint',
                )}
              >
                <option value="">{t('checkout', 'selectCommune')}</option>
                {communes.map((c) => (
                  <option key={c.code} value={c.code}>
                    {pick(c, 'name', locale)}
                  </option>
                ))}
              </Select>
              {communeStatus !== 'ready' && (
                <p
                  id="communeCode-hint"
                  className={`mt-1 text-xs ${communeStatus === 'error' ? 'text-danger' : 'text-muted'}`}
                  aria-live="polite"
                >
                  {communeStatus === 'idle' && t('checkout', 'communeNeedsWilaya')}
                  {communeStatus === 'loading' && t('checkout', 'communeLoading')}
                  {communeStatus === 'error' && (
                    <>
                      {t('checkout', 'communeError')}{' '}
                      <button
                        type="button"
                        onClick={() => setAttempt((n) => n + 1)}
                        className="font-medium text-forest underline underline-offset-4"
                      >
                        {t('checkout', 'communeRetry')}
                      </button>
                    </>
                  )}
                </p>
              )}
              {fieldError('communeCode')}
            </div>
            {/* Home delivery only, optional (D-051). The field keeps its text if the customer switches back;
                nothing moves focus. Height and fade, none under reduced motion. */}
            <AnimatePresence initial={false}>
              {deliveryType === 'HOME' && (
                <motion.div
                  key="address"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="-mx-1 mb-0! overflow-hidden px-1"
                >
                  <div className="pb-5">
                    <Label htmlFor="address">{t('checkout', 'address')}</Label>
                    <Textarea
                      id="address"
                      name="address"
                      rows={3}
                      autoComplete="street-address"
                      maxLength={500}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      aria-invalid={Boolean(errors.address)}
                      aria-describedby={describedBy('address', 'address-hint')}
                    />
                    <p id="address-hint" className="mt-1 text-xs text-muted">
                      {t('checkout', 'addressHint')}
                    </p>
                    {fieldError('address')}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div>
              <Label htmlFor="note">{t('checkout', 'note')}</Label>
              <Textarea id="note" name="note" rows={2} maxLength={500} />
            </div>
          </fieldset>
        </div>

        <aside className="lg:col-span-5">
          <div className="border border-line bg-white p-6 sm:p-8 lg:sticky lg:top-28">
            <h2 className="font-display text-display-4 text-forest">{t('checkout', 'summary')}</h2>
            <ul className="mt-4 divide-y divide-line text-sm">
              {orderable.map((item) => (
                <li key={item.variantId} className="flex justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate">{pick(item, 'productName', locale)}</span>
                    <span className="block text-xs text-muted">
                      {pick(item, 'variantName', locale)} × {item.quantity}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatPrice(Number(item.price) * item.quantity, locale)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">{t('checkout', 'subtotal')}</dt>
                <dd className="tabular-nums">
                  {quote ? formatPrice(quote.subtotal, locale) : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">{t('checkout', 'deliveryFee')}</dt>
                <dd className="tabular-nums">
                  {quote?.deliveryFee !== null && quote?.deliveryFee !== undefined
                    ? formatPrice(quote.deliveryFee, locale)
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base font-medium">
                <dt>{t('checkout', 'total')}</dt>
                <dd className="tabular-nums" aria-live="polite">
                  {quote?.total ? formatPrice(quote.total, locale) : '—'}
                </dd>
              </div>
            </dl>
            {!wilayaCode && (
              <p className="mt-3 text-xs text-muted">{t('checkout', 'selectWilayaForFee')}</p>
            )}

            <div className="mt-6 border-s-2 border-champagne bg-ivory p-4">
              <p className="text-sm font-semibold text-forest">{t('checkout', 'payment')}</p>
              <p className="mt-1 font-medium">{t('checkout', 'codTitle')}</p>
              <p className="mt-1 text-sm text-muted">{t('checkout', 'codText')}</p>
            </div>

            {submitError && (
              <p className="mt-4 text-sm text-danger" role="alert">
                {submitError}
              </p>
            )}
            <Button
              type="submit"
              className="mt-6 w-full"
              loading={submitting}
              disabled={rates.length === 0 || !quote?.total}
            >
              {submitting ? t('checkout', 'submitting') : t('checkout', 'submit')}
            </Button>
          </div>
        </aside>
      </form>
    </Container>
  );
}

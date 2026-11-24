import { useState, type KeyboardEvent } from 'react';
import { ScanLine, X } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { normalizeBarcode } from '@/lib/barcode';
import { addVariantBarcode, deleteVariantBarcode } from '@/services/admin';
import type { VariantBarcode } from '@/types/admin';
import { Input, Label } from '@/components/ui/Field';
import { barcodeErrorMessage, rejectionMessage } from './barcodeMessages';

/** Same limit as the API's `barcodes` array (D-043). */
export const MAX_BARCODES = 20;

/** Saved immediately through the barcode endpoints (an existing variant). */
interface LiveTarget {
  productId: string;
  variantId: string;
  barcodes: VariantBarcode[];
  onChanged: () => void;
}

type Status = { kind: 'error' | 'info'; text: string } | null;

/**
 * "Codes-barres" input (D-043). Each scan ends with Enter: the code is normalized and becomes a
 * chip, the input is cleared and keeps the focus for the next scan, and Enter never submits the
 * surrounding form. Without `live` the chips are staged and sent with the form as hidden
 * `barcodes` inputs (new product, new variant); with `live` each add or remove is saved at once.
 */
export function BarcodeField({
  prefix,
  form,
  live,
}: {
  prefix: string;
  form?: string;
  live?: LiveTarget;
}) {
  const { locale } = useLocale();
  const t = useT();
  const inputId = `${prefix}-barcodes`;
  const hintId = `${inputId}-hint`;
  const statusId = `${inputId}-status`;
  const [value, setValue] = useState('');
  const [codes, setCodes] = useState<VariantBarcode[]>(() => live?.barcodes ?? []);
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState(0);

  async function add(raw: string) {
    const result = normalizeBarcode(raw);
    if (!result.ok) {
      setStatus({ kind: 'error', text: rejectionMessage(result.reason, t) });
      return;
    }
    const code = result.code;
    setValue('');
    if (codes.some((c) => c.code === code)) {
      setStatus({ kind: 'info', text: t('adminCatalog', 'barcodeDuplicate') });
      return;
    }
    if (codes.length >= MAX_BARCODES) {
      setStatus({ kind: 'error', text: t('adminCatalog', 'barcodeLimit', { max: MAX_BARCODES }) });
      return;
    }
    if (!live) {
      setCodes((prev) => [...prev, { id: code, code }]);
      setStatus(null);
      return;
    }
    setPending((n) => n + 1);
    setStatus({ kind: 'info', text: t('adminCatalog', 'barcodeSaving') });
    try {
      const saved = await addVariantBarcode(live.productId, live.variantId, code);
      setCodes((prev) => [...prev, { id: saved.id, code: saved.code }]);
      setStatus({ kind: 'info', text: t('adminCatalog', 'barcodeAdded', { code }) });
      live.onChanged();
    } catch (err) {
      setStatus({
        kind: 'error',
        text: barcodeErrorMessage(err, t, locale) ?? t('admin', 'saveError'),
      });
    } finally {
      setPending((n) => n - 1);
    }
  }

  async function remove(barcode: VariantBarcode) {
    if (!live) {
      setCodes((prev) => prev.filter((c) => c.code !== barcode.code));
      setStatus(null);
    } else {
      setPending((n) => n + 1);
      try {
        await deleteVariantBarcode(live.productId, live.variantId, barcode.id);
        setCodes((prev) => prev.filter((c) => c.id !== barcode.id));
        setStatus({
          kind: 'info',
          text: t('adminCatalog', 'barcodeRemoved', { code: barcode.code }),
        });
        live.onChanged();
      } catch {
        setStatus({ kind: 'error', text: t('admin', 'saveError') });
      } finally {
        setPending((n) => n - 1);
      }
    }
    document.getElementById(inputId)?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    // A scanner ends every code with Enter: never submit the variant form from here.
    e.preventDefault();
    if (value.trim()) void add(value);
  }

  return (
    <div className="@md:col-span-2 @3xl:col-span-4">
      <Label htmlFor={inputId}>{t('adminCatalog', 'barcodes')}</Label>
      {/* Left-to-right like the code itself, so the icon and the padding stay on one side in Arabic. */}
      <div className="relative" dir="ltr">
        <ScanLine
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <Input
          id={inputId}
          placeholder={t('adminCatalog', 'barcodesPlaceholder')}
          className="ps-9"
          type="text"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          maxLength={200}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (status?.kind === 'error') setStatus(null);
          }}
          onKeyDown={onKeyDown}
          // A code typed by hand and left in the field is not lost when the form is saved.
          onBlur={() => {
            if (!live && value.trim() && normalizeBarcode(value).ok) void add(value);
          }}
          aria-describedby={`${hintId} ${statusId}`}
          aria-invalid={status?.kind === 'error' ? true : undefined}
          aria-busy={pending > 0 || undefined}
        />
      </div>
      <p id={hintId} className="mt-1 text-xs text-muted">
        {t('adminCatalog', 'barcodesHint')}
      </p>
      <p
        id={statusId}
        aria-live="polite"
        className={`min-h-5 text-sm ${status?.kind === 'error' ? 'text-danger' : 'text-muted'}`}
      >
        {status?.text}
      </p>
      {codes.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-2" aria-label={t('adminCatalog', 'barcodes')}>
          {codes.map((c) => (
            <li
              key={c.id}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-white ps-3 text-sm"
            >
              <span dir="ltr" className="font-mono tabular-nums">
                {c.code}
              </span>
              <button
                type="button"
                onClick={() => void remove(c)}
                disabled={pending > 0}
                aria-label={t('adminCatalog', 'barcodeRemove', { code: c.code })}
                className="inline-flex size-9 items-center justify-center rounded-full text-muted hover:text-danger disabled:opacity-50"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
              {!live && <input type="hidden" name="barcodes" value={c.code} form={form} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

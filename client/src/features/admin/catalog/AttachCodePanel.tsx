import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { addVariantBarcode } from '@/services/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { barcodeErrorMessage } from './barcodeMessages';

/** A variant the unknown code can be attached to. */
export interface AttachOption {
  variantId: string;
  productId: string;
  sku: string;
  /** "Product — variant", in both languages. */
  nameFr: string;
  nameAr: string;
  /** Extra line after the SKU (stock…). */
  detail?: string;
}

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

/**
 * "Code inconnu {code} : l'associer à une version ?" (D-043). Shown when a scanned code matches no
 * SKU or barcode: search a variant by name or SKU, confirm, and the code is saved as one of its
 * barcodes; the caller then carries on (adds the line, selects the variant). Escape or Cancel
 * closes it and the caller returns the focus to its search field.
 */
export function AttachCodePanel({
  code,
  search,
  onAttached,
  onCancel,
}: {
  code: string;
  search: (term: string, signal: AbortSignal) => Promise<AttachOption[]>;
  onAttached: (option: AttachOption) => void;
  onCancel: () => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  const titleId = useId();
  const statusId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState('');
  const [options, setOptions] = useState<AttachOption[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<AttachOption | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => inputRef.current?.focus(), []);

  const query = term.trim();
  const tooShort = query.length < MIN_CHARS;
  useEffect(() => {
    if (tooShort) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        setOptions(await search(query, controller.signal));
      } catch {
        // Aborted by a newer search, or a network error: keep the previous list.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, tooShort, search]);

  async function confirm() {
    if (!selected || busy) return;
    setBusy(true);
    setError(null);
    try {
      await addVariantBarcode(selected.productId, selected.variantId, code);
      onAttached(selected);
    } catch (err) {
      setError(barcodeErrorMessage(err, t, locale) ?? t('admin', 'saveError'));
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  }

  // The code sits inside the sentence; it is rendered left-to-right on its own in Arabic too.
  const [before, after = ''] = t('adminCatalog', 'unknownCodeTitle', { code: '\u0000' }).split(
    '\u0000',
  );
  const list = tooShort ? [] : (options ?? []);
  const status = tooShort
    ? t('adminCatalog', 'unknownCodeSearchHint')
    : loading
      ? t('adminCatalog', 'unknownCodeSearching')
      : options && options.length === 0
        ? t('adminCatalog', 'unknownCodeNone')
        : '';

  return (
    <section
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      className="mt-3 border border-warning/40 bg-ivory p-4"
    >
      <h3 id={titleId} className="text-sm font-semibold text-forest">
        {before}
        <span dir="ltr" className="font-mono">
          {code}
        </span>
        {after}
      </h3>
      <p className="mt-1 text-xs text-muted">{t('adminCatalog', 'unknownCodeHint')}</p>

      <div className="mt-3">
        <Label htmlFor={`${titleId}-search`}>{t('adminCatalog', 'unknownCodeSearch')}</Label>
        <Input
          ref={inputRef}
          id={`${titleId}-search`}
          type="search"
          autoComplete="off"
          maxLength={100}
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            setSelected(null);
          }}
          onKeyDown={(e) => {
            // Enter picks the only result; it never submits the page's form.
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (list.length === 1) setSelected(list[0]!);
          }}
          aria-describedby={statusId}
        />
        <p id={statusId} aria-live="polite" className="mt-1.5 min-h-5 text-xs text-muted">
          {status}
        </p>
      </div>

      {list.length > 0 && (
        <fieldset className="mt-1">
          <legend className="sr-only">{t('adminCatalog', 'unknownCodeSearch')}</legend>
          <ul className="max-h-64 divide-y divide-line overflow-y-auto border border-line bg-white text-sm">
            {list.map((o) => (
              <li key={o.variantId}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 has-checked:bg-ivory">
                  <input
                    type="radio"
                    name={`${titleId}-variant`}
                    checked={selected?.variantId === o.variantId}
                    onChange={() => setSelected(o)}
                    className="accent-forest"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{pick(o, 'name', locale)}</span>
                    <span className="block text-xs text-muted">
                      <span dir="ltr">{o.sku}</span>
                      {o.detail && <> · {o.detail}</>}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <div aria-live="assertive">
        {error && (
          <div className="mt-3">
            <Notice kind="error">{error}</Notice>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button
          type="button"
          className="px-4 py-2"
          onClick={confirm}
          disabled={!selected}
          loading={busy}
        >
          {busy
            ? t('adminCatalog', 'unknownCodeAttaching')
            : t('adminCatalog', 'unknownCodeConfirm')}
        </Button>
        <Button type="button" variant="ghost" className="px-4 py-2" onClick={onCancel}>
          {t('admin', 'cancel')}
        </Button>
      </div>
    </section>
  );
}

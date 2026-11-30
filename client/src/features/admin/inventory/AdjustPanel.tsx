import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useRevalidator } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { adjustStock, fetchInventory } from '@/services/admin';
import type { StockRow } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label, RequiredLegend, RequiredMark } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { normalizeBarcode } from '@/lib/barcode';
import { AttachCodePanel, type AttachOption } from '@/features/admin/catalog/AttachCodePanel';
import { cdnImage } from '@/lib/image';

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

/** Variants offered by the "unknown code" panel (D-043): any variant, as in this picker. */
async function attachOptions(term: string, signal: AbortSignal): Promise<AttachOption[]> {
  const { variants } = await fetchInventory({ search: term, page: 1 }, signal);
  return variants.map((v) => ({
    variantId: v.id,
    productId: v.product.id,
    sku: v.sku,
    nameFr: `${v.product.nameFr} — ${v.nameFr}`,
    nameAr: `${v.product.nameAr} — ${v.nameAr}`,
  }));
}

/**
 * "Ajuster le stock" panel: pick a variant by product name or SKU, enter a signed quantity and an
 * optional note. Adjustments go through POST /admin/inventory/adjustments (atomic, never below
 * zero, recorded as MANUAL_ADJUSTMENT with the actor).
 */
export function AdjustPanel({ id }: { id: string }) {
  const { locale } = useLocale();
  const t = useT();
  const revalidator = useRevalidator();
  const { msg, setMsg, busy, run } = useAction();
  const [variant, setVariant] = useState<StockRow | null>(null);
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const pickerRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);
  const previewId = useId();
  /** A scanned code that matched no SKU or barcode, offered for attaching (D-043). */
  const [unknownCode, setUnknownCode] = useState<string | null>(null);

  // Opening the panel puts the cursor in the SKU field.
  useEffect(() => {
    pickerRef.current?.focus();
  }, []);

  function choose(row: StockRow) {
    setVariant(row);
    setUnknownCode(null);
    setMsg(null);
    // The quantity field is rendered enabled in the same commit; focus it next frame.
    requestAnimationFrame(() => quantityRef.current?.focus());
  }

  /** The code now belongs to the chosen variant: select it, found by that code. */
  async function onAttached(option: AttachOption) {
    const code = unknownCode;
    setUnknownCode(null);
    if (!code) return;
    try {
      const { variants } = await fetchInventory({ search: code, page: 1 });
      const row = variants.find((v) => v.id === option.variantId);
      if (row) {
        choose(row);
        setMsg({
          kind: 'success',
          text: t('adminCatalog', 'unknownCodeAttached', { code, sku: option.sku }),
        });
      }
    } catch {
      setMsg({ kind: 'error', text: t('admin', 'saveError') });
    }
  }

  function cancelAttach() {
    setUnknownCode(null);
    requestAnimationFrame(() => pickerRef.current?.focus());
  }

  function change() {
    setVariant(null);
    setMsg(null);
    requestAnimationFrame(() => pickerRef.current?.focus());
  }

  const parsed = Number(quantity);
  const validNumber = quantity.trim() !== '' && Number.isInteger(parsed);
  const preview = variant && validNumber ? variant.stockQuantity + parsed : null;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!variant) return;
    if (!validNumber || parsed === 0) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'invalidQuantity') });
      return;
    }
    const trimmed = note.trim();
    let updated: StockRow | null = null;
    const ok = await run(
      async () => {
        const result = await adjustStock({
          variantId: variant.id,
          quantity: parsed,
          ...(trimmed ? { note: trimmed } : {}),
        });
        updated = result.variant;
      },
      {
        success: t('adminCatalog', 'adjusted'),
        error: t('admin', 'saveError'),
        conflict: t('adminCatalog', 'negativeStock'),
      },
    );
    if (ok) {
      if (updated) setVariant(updated);
      setQuantity('');
      setNote('');
      revalidator.revalidate();
    }
  }

  return (
    <section
      id={id}
      aria-label={t('adminCatalog', 'adjustStock')}
      className="border border-line bg-white p-4"
    >
      <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-4">
        <RequiredLegend className="sm:col-span-4" />
        <div className="sm:col-span-2">
          {variant ? (
            <>
              <span className="mb-1.5 block text-sm font-medium text-charcoal">
                {t('adminCatalog', 'variantPicker')}
                <RequiredMark />
              </span>
              <div className="flex min-h-12 items-center gap-3">
                <div className="size-12 shrink-0 overflow-hidden bg-ivory">
                  {variant.product.image && (
                    <img
                      src={cdnImage(variant.product.image.url, 160)}
                      alt=""
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{pick(variant.product, 'name', locale)}</span>
                  <span className="block text-xs text-muted">
                    {pick(variant, 'name', locale)} · <span dir="ltr">{variant.sku}</span>
                  </span>
                </div>
                <div className="text-end text-sm">
                  <span className="block text-xs text-muted">
                    {t('adminCatalog', 'currentStock')}
                  </span>
                  <span className="font-semibold tabular-nums">{variant.stockQuantity}</span>
                </div>
                <button
                  type="button"
                  onClick={change}
                  className="min-h-11 px-2 text-sm underline underline-offset-4"
                >
                  {t('adminCatalog', 'changeVariant')}
                </button>
              </div>
            </>
          ) : (
            <VariantPicker inputRef={pickerRef} onPick={choose} onUnknown={setUnknownCode} />
          )}
        </div>

        <div>
          <Label htmlFor="adjust-quantity" required>
            {t('adminCatalog', 'quantity')}
          </Label>
          <Input
            ref={quantityRef}
            id="adjust-quantity"
            name="quantity"
            required
            type="number"
            inputMode="numeric"
            step={1}
            min={variant ? -variant.stockQuantity : undefined}
            max={1000000}
            dir="ltr"
            placeholder="+/−"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            disabled={!variant}
            aria-describedby={previewId}
            aria-invalid={preview !== null && preview < 0 ? true : undefined}
            className="text-start"
          />
          <p id={previewId} className="mt-1.5 min-h-5 text-xs" aria-live="polite">
            {preview !== null &&
              parsed !== 0 &&
              (preview < 0 ? (
                <span className="text-danger">
                  {t('adminCatalog', 'newStockNegative', { count: preview })}
                </span>
              ) : (
                <span className="text-muted">
                  {t('adminCatalog', 'newStockPreview', { count: preview })}
                </span>
              ))}
          </p>
        </div>

        <div>
          <Label htmlFor="adjust-note">{t('adminCatalog', 'note')}</Label>
          <Input
            id="adjust-note"
            name="note"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={!variant}
          />
        </div>

        <div className="sm:col-span-4">
          <Button type="submit" loading={busy} disabled={!variant}>
            {t('adminCatalog', 'adjust')}
          </Button>
        </div>
      </form>
      {unknownCode && !variant && (
        <AttachCodePanel
          key={unknownCode}
          code={unknownCode}
          search={attachOptions}
          onAttached={onAttached}
          onCancel={cancelAttach}
        />
      )}
      {msg && (
        <div className="mt-3">
          <Notice kind={msg.kind}>{msg.text}</Notice>
        </div>
      )}
    </section>
  );
}

/**
 * ARIA 1.2 combobox over the variant list: type 2+ characters, arrows to move, Enter to pick.
 * Enter without a highlighted option looks the term up at once (a scan ends with Enter): an exact
 * SKU or barcode match is picked, and a code nobody owns is handed to `onUnknown` (D-043).
 */
function VariantPicker({
  inputRef,
  onPick,
  onUnknown,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  onPick: (row: StockRow) => void;
  onUnknown: (code: string) => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<StockRow[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const hintId = useId();
  const optionId = (i: number) => `${listId}-${i}`;

  const term = query.trim();
  const tooShort = term.length < MIN_CHARS;
  // Below 2 characters the last results are hidden rather than cleared.
  const list = tooShort ? [] : options;
  const expanded = open && list.length > 0;
  useEffect(() => {
    if (tooShort) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const { variants } = await fetchInventory({ search: term, page: 1 }, controller.signal);
        setOptions(variants);
        setActive(-1);
        setOpen(true);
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
  }, [term, tooShort]);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (list.length === 0) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + list.length) % list.length);
    } else if (e.key === 'Enter') {
      // Enter never submits the adjust form from this field.
      e.preventDefault();
      const highlighted = expanded && active >= 0 ? list[active] : undefined;
      if (highlighted) onPick(highlighted);
      else if (!tooShort) void lookup(term);
    } else if (e.key === 'Escape') {
      if (expanded) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      }
    }
  }

  async function lookup(value: string) {
    setLoading(true);
    try {
      const { variants } = await fetchInventory({ search: value, page: 1 });
      const exact = variants.find((v) => v.matchedBy && v.matchedBy !== 'TEXT');
      const scanned = normalizeBarcode(value);
      if (exact) {
        onPick(exact);
      } else if (scanned.ok && (variants.length === 0 || /^[0-9]+$/.test(scanned.code))) {
        setOpen(false);
        onUnknown(scanned.code);
      } else if (variants.length === 1) {
        onPick(variants[0]!);
      } else {
        setOptions(variants);
        setActive(-1);
        setOpen(true);
      }
    } catch {
      // Network error: the debounced search will show what it can.
    } finally {
      setLoading(false);
    }
  }

  const status = tooShort
    ? t('adminCatalog', 'variantPickerHint')
    : loading
      ? t('adminCatalog', 'variantSearching')
      : open && list.length === 0
        ? t('adminCatalog', 'noVariants')
        : '';

  return (
    <div className="relative">
      <Label htmlFor="adjust-variant" required>
        {t('adminCatalog', 'variantPicker')}
      </Label>
      <Input
        ref={inputRef}
        id="adjust-variant"
        type="text"
        role="combobox"
        aria-required="true"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        aria-describedby={hintId}
        placeholder={t('adminCatalog', 'variantPickerPlaceholder')}
        maxLength={100}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      <p id={hintId} className="mt-1.5 min-h-5 text-xs text-muted" aria-live="polite">
        {status}
      </p>
      <ul
        id={listId}
        role="listbox"
        aria-label={t('adminCatalog', 'variantPicker')}
        hidden={!expanded}
        className="absolute inset-x-0 top-19 z-20 max-h-72 overflow-y-auto border border-line bg-white shadow-lift"
      >
        {list.map((row, i) => (
          <li
            key={row.id}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            // mousedown, not click: picking must happen before the input's blur closes the list.
            onMouseDown={(e) => {
              e.preventDefault();
              onPick(row);
            }}
            onMouseEnter={() => setActive(i)}
            className={`cursor-pointer px-3 py-2.5 text-sm ${i === active ? 'bg-ivory' : ''}`}
          >
            <span className="font-medium">{pick(row.product, 'name', locale)}</span>
            {' · '}
            {pick(row, 'name', locale)}
            {' · '}
            <span dir="ltr">{row.sku}</span>{' '}
            <span className="text-muted tabular-nums">
              ({t('adminCatalog', 'stockShort', { count: row.stockQuantity })})
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

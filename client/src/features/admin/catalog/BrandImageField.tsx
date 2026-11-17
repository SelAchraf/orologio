import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react';
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { removeBrandImage, uploadBrandImage } from '@/services/admin';
import type { AdminBrand } from '@/types/admin';
import type { useAction } from '@/features/admin/useAction';
import { MAX_BYTES, TYPES } from './form';

const iconButton =
  'flex size-10 items-center justify-center border border-line bg-white text-forest transition-colors hover:border-forest disabled:cursor-not-allowed disabled:opacity-40';

/**
 * Square logo well for one brand row: click or drop a file to upload, instant local preview,
 * replace and remove.
 *
 * With an existing `brand` the file is sent at once. On the creation row (`brand` null) the file
 * is only staged through `onStage`, and the row uploads it once the brand exists. The row owns
 * `action`, so its result message is shown across the full row width.
 */
export function BrandImageField({
  brand,
  name,
  staged,
  onStage,
  onChanged,
  action,
}: {
  brand: AdminBrand | null;
  /** Current brand name, for the monogram placeholder. */
  name: string;
  staged?: File | null;
  onStage?: (file: File | null) => void;
  onChanged: () => void;
  action: ReturnType<typeof useAction>;
}) {
  const t = useT();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const { setMsg, busy, run } = action;
  const [dragging, setDragging] = useState(false);
  // Local preview of the file being uploaded to an existing brand.
  const [preview, setPreview] = useState<string | null>(null);

  // Local preview of the file staged on the creation row; released when it changes.
  const stagedUrl = useMemo(() => (staged ? URL.createObjectURL(staged) : null), [staged]);
  useEffect(() => {
    if (!stagedUrl) return;
    return () => URL.revokeObjectURL(stagedUrl);
  }, [stagedUrl]);

  const shown = preview ?? stagedUrl ?? brand?.imageUrl ?? null;

  async function accept(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type) || file.size > MAX_BYTES) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'imageInvalid') });
      return;
    }
    if (!brand) {
      setMsg(null);
      onStage?.(file);
      return;
    }
    const local = URL.createObjectURL(file);
    setPreview(local);
    const ok = await run(() => uploadBrandImage(brand.id, file), {
      success: t('adminCatalog', 'brandLogoSaved'),
      error: t('adminCatalog', 'imageInvalid'),
      unavailable: t('adminCatalog', 'uploadsUnavailable'),
    });
    setPreview(null);
    URL.revokeObjectURL(local);
    if (ok) onChanged();
  }

  async function remove() {
    if (!brand) {
      onStage?.(null);
      return;
    }
    if (!window.confirm(t('adminCatalog', 'brandLogoConfirmRemove'))) return;
    const ok = await run(() => removeBrandImage(brand.id), {
      success: t('adminCatalog', 'brandLogoRemoved'),
      error: t('admin', 'saveError'),
    });
    if (ok) onChanged();
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (!busy) void accept(e.dataTransfer.files[0]);
  }

  const monogram = name.trim().charAt(0).toUpperCase();

  return (
    <div className="w-20 shrink-0">
      <span className="mb-1.5 block text-sm font-medium text-charcoal">
        {t('adminCatalog', 'brandLogo')}
      </span>
      <label
        htmlFor={inputId}
        title={t('adminCatalog', 'brandLogoHint')}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative flex size-20 cursor-pointer items-center justify-center overflow-hidden border bg-ivory transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-forest ${
          dragging ? 'border-forest bg-champagne-soft/40' : 'border-line hover:border-forest'
        } ${busy ? 'pointer-events-none' : ''}`}
      >
        <input
          ref={input}
          id={inputId}
          type="file"
          accept={TYPES.join(',')}
          className="sr-only"
          aria-label={`${t('adminCatalog', 'brandLogoPick')}${name ? ` (${name})` : ''}`}
          aria-describedby={`${inputId}-hint`}
          disabled={busy}
          onChange={(e) => {
            void accept(e.currentTarget.files?.[0]);
            e.currentTarget.value = '';
          }}
        />
        {shown ? (
          <img
            src={shown}
            alt=""
            width={80}
            height={80}
            className={`size-full bg-white object-contain p-1.5 transition-opacity ${busy ? 'opacity-40' : ''}`}
          />
        ) : monogram ? (
          <span className="font-display text-3xl text-forest/40" aria-hidden="true">
            {monogram}
          </span>
        ) : (
          <ImagePlus className="size-6 text-muted" aria-hidden="true" />
        )}
        {busy && (
          <span
            className="absolute size-5 animate-spin rounded-full border-2 border-forest border-t-transparent"
            aria-hidden="true"
          />
        )}
      </label>
      <span id={`${inputId}-hint`} className="sr-only">
        {t('adminCatalog', 'brandLogoHint')}
      </span>

      {shown && (
        <div className="mt-2 flex">
          <button
            type="button"
            className={iconButton}
            onClick={() => input.current?.click()}
            disabled={busy}
            aria-label={t('adminCatalog', 'brandLogoReplace')}
            title={t('adminCatalog', 'brandLogoReplace')}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`${iconButton} -ms-px hover:text-danger`}
            onClick={remove}
            disabled={busy}
            aria-label={t('adminCatalog', 'brandLogoRemove')}
            title={t('adminCatalog', 'brandLogoRemove')}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react';
import { ImagePlus, RefreshCw, Trash2, Undo2 } from 'lucide-react';
import { useT } from '@/lib/i18n';
import type { ActionMessage } from '@/features/admin/useAction';
import { MAX_BYTES, TYPES } from './form';
import type { ImageChange } from './imageDraft';
import { cdnImage } from '@/lib/image';

const iconButton =
  'flex size-10 items-center justify-center border border-line bg-white text-forest transition-colors hover:border-forest disabled:cursor-not-allowed disabled:opacity-40';

/**
 * Square logo well of the brand form: click or drop a file, instant local preview, replace and
 * remove. Nothing is sent from here (D-035): the choice is kept in `change` and the page applies
 * it when Save (or Create) is pressed. `savedUrl` is the saved logo.
 */
export function BrandImageField({
  savedUrl,
  name,
  change,
  onChange,
  onMessage,
  disabled,
}: {
  savedUrl: string | null;
  /** Current brand name, for the monogram placeholder. */
  name: string;
  change: ImageChange;
  onChange: (change: ImageChange) => void;
  onMessage: (msg: ActionMessage) => void;
  /** True while the page saves. */
  disabled: boolean;
}) {
  const t = useT();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const busy = disabled;
  const [dragging, setDragging] = useState(false);

  // Local preview of the chosen file; released when it changes.
  const file = change && 'file' in change ? change.file : null;
  const fileUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    if (!fileUrl) return;
    return () => URL.revokeObjectURL(fileUrl);
  }, [fileUrl]);

  const removing = Boolean(change && 'remove' in change);
  const shown = fileUrl ?? (removing ? null : savedUrl);

  function accept(picked: File | undefined) {
    if (!picked) return;
    if (!TYPES.includes(picked.type) || picked.size > MAX_BYTES) {
      onMessage({ kind: 'error', text: t('adminCatalog', 'imageInvalid') });
      return;
    }
    onMessage(null);
    onChange({ file: picked });
  }

  function remove() {
    onMessage(null);
    onChange(savedUrl ? { remove: true } : null);
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (!busy) accept(e.dataTransfer.files[0]);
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
            accept(e.currentTarget.files?.[0]);
            e.currentTarget.value = '';
          }}
        />
        {shown ? (
          <img
            src={cdnImage(shown, 640)}
            alt=""
            width={80}
            height={80}
            className={`size-full bg-white object-contain p-1.5 transition-opacity ${busy && file ? 'opacity-40' : ''}`}
          />
        ) : monogram ? (
          <span className="font-display text-3xl text-forest/40" aria-hidden="true">
            {monogram}
          </span>
        ) : (
          <ImagePlus className="size-6 text-muted" aria-hidden="true" />
        )}
        {busy && change && (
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

/** Edit page: what Save will do with the logo, and a link to undo it. */
export function BrandImagePending({
  change,
  onUndo,
  disabled,
}: {
  change: ImageChange;
  onUndo: () => void;
  disabled: boolean;
}) {
  const t = useT();
  if (!change) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      {t('adminCatalog', 'file' in change ? 'brandLogoChangePending' : 'brandLogoRemovePending')}
      <button
        type="button"
        className="inline-flex items-center gap-1 text-forest underline underline-offset-4 disabled:opacity-40"
        onClick={onUndo}
        disabled={disabled}
      >
        <Undo2 className="size-3.5" aria-hidden="true" />
        {t('adminCatalog', 'imageUndo')}
      </button>
    </p>
  );
}

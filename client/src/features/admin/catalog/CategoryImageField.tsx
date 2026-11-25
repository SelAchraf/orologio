import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react';
import { ImagePlus, RefreshCw, Trash2, Undo2 } from 'lucide-react';
import { useT } from '@/lib/i18n';
import type { ActionMessage } from '@/features/admin/useAction';
import { MAX_BYTES, TYPES } from './form';
import type { ImageChange } from './imageDraft';
import { cdnImage } from '@/lib/image';

const iconButton =
  'flex min-h-10 items-center justify-center gap-2 border border-line bg-white px-3 text-sm text-forest transition-colors hover:border-forest disabled:cursor-not-allowed disabled:opacity-40';

/**
 * The category's picture, shown on the home page Collections cards (3:2, cropped to fill).
 * Click or drop a file. Nothing is sent from here (D-035): picking, replacing or removing only
 * sets `change`, with an instant preview, and the page applies it when Save (or Create) is
 * pressed. `savedUrl` is the saved picture; `isNew` is true on the creation form.
 */
export function CategoryImageField({
  savedUrl,
  isNew,
  change,
  onChange,
  onMessage,
  disabled,
}: {
  savedUrl: string | null;
  isNew: boolean;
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
    onMessage(isNew ? { kind: 'success', text: t('adminCatalog', 'categoryImagePending') } : null);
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

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-charcoal">
        {t('adminCatalog', 'categoryImage')}
      </span>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative flex aspect-3/2 w-full max-w-sm cursor-pointer items-center justify-center overflow-hidden border bg-ivory transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-forest ${
          dragging ? 'border-forest bg-champagne-soft/40' : 'border-line hover:border-forest'
        } ${busy ? 'pointer-events-none' : ''}`}
      >
        <input
          ref={input}
          id={inputId}
          type="file"
          accept={TYPES.join(',')}
          className="sr-only"
          aria-label={t('adminCatalog', 'categoryImagePick')}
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
            className={`size-full object-cover transition-opacity ${busy && file ? 'opacity-40' : ''}`}
          />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-muted">
            <ImagePlus className="size-6" aria-hidden="true" />
            {t('adminCatalog', 'categoryImagePick')}
          </span>
        )}
        {busy && change && (
          <span
            className="absolute size-6 animate-spin rounded-full border-2 border-forest border-t-transparent"
            aria-hidden="true"
          />
        )}
      </label>
      <p id={`${inputId}-hint`} className="mt-1 max-w-sm text-xs text-muted">
        {t('adminCatalog', 'categoryImageHint')}
      </p>

      {shown && (
        <div className="mt-2 flex">
          <button
            type="button"
            className={iconButton}
            onClick={() => input.current?.click()}
            disabled={busy}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            {t('adminCatalog', 'categoryImageReplace')}
          </button>
          <button
            type="button"
            className={`${iconButton} -ms-px hover:text-danger`}
            onClick={remove}
            disabled={busy}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            {t('adminCatalog', 'categoryImageRemove')}
          </button>
        </div>
      )}

      {!isNew && change && (
        <p className="mt-2 flex max-w-sm flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {t('adminCatalog', file ? 'categoryImageChangePending' : 'categoryImageRemovePending')}
          <button
            type="button"
            className="inline-flex items-center gap-1 text-forest underline underline-offset-4 disabled:opacity-40"
            onClick={() => {
              onMessage(null);
              onChange(null);
            }}
            disabled={busy}
          >
            <Undo2 className="size-3.5" aria-hidden="true" />
            {t('adminCatalog', 'imageUndo')}
          </button>
        </p>
      )}
    </div>
  );
}

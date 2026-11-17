import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react';
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { removeCategoryImage, uploadCategoryImage } from '@/services/admin';
import type { AdminCategory } from '@/types/admin';
import type { useAction } from '@/features/admin/useAction';
import { MAX_BYTES, TYPES } from './form';

const iconButton =
  'flex min-h-10 items-center justify-center gap-2 border border-line bg-white px-3 text-sm text-forest transition-colors hover:border-forest disabled:cursor-not-allowed disabled:opacity-40';

/**
 * The category's picture, shown on the home page Collections cards (3:2, cropped to fill).
 * Click or drop a file. For an existing `category` the file is uploaded at once; in the creation
 * form (`category` null) it is staged through `onStage` and uploaded once the category exists.
 */
export function CategoryImageField({
  category,
  staged,
  onStage,
  onChanged,
  action,
}: {
  category: AdminCategory | null;
  staged: File | null;
  onStage: (file: File | null) => void;
  onChanged: () => void;
  action: ReturnType<typeof useAction>;
}) {
  const t = useT();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const { setMsg, busy, run } = action;
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const stagedUrl = useMemo(() => (staged ? URL.createObjectURL(staged) : null), [staged]);
  useEffect(() => {
    if (!stagedUrl) return;
    return () => URL.revokeObjectURL(stagedUrl);
  }, [stagedUrl]);

  const shown = preview ?? stagedUrl ?? category?.imageUrl ?? null;

  async function accept(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type) || file.size > MAX_BYTES) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'imageInvalid') });
      return;
    }
    if (!category) {
      setMsg({ kind: 'success', text: t('adminCatalog', 'categoryImagePending') });
      onStage(file);
      return;
    }
    const local = URL.createObjectURL(file);
    setPreview(local);
    const ok = await run(() => uploadCategoryImage(category.id, file), {
      success: t('adminCatalog', 'categoryImageSaved'),
      error: t('adminCatalog', 'imageInvalid'),
      unavailable: t('adminCatalog', 'uploadsUnavailable'),
    });
    setPreview(null);
    URL.revokeObjectURL(local);
    if (ok) onChanged();
  }

  async function remove() {
    if (!category) {
      setMsg(null);
      onStage(null);
      return;
    }
    if (!window.confirm(t('adminCatalog', 'categoryImageConfirmRemove'))) return;
    const ok = await run(() => removeCategoryImage(category.id), {
      success: t('adminCatalog', 'categoryImageRemoved'),
      error: t('admin', 'saveError'),
    });
    if (ok) onChanged();
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (!busy) void accept(e.dataTransfer.files[0]);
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
            void accept(e.currentTarget.files?.[0]);
            e.currentTarget.value = '';
          }}
        />
        {shown ? (
          <img
            src={shown}
            alt=""
            className={`size-full object-cover transition-opacity ${busy ? 'opacity-40' : ''}`}
          />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-muted">
            <ImagePlus className="size-6" aria-hidden="true" />
            {t('adminCatalog', 'categoryImagePick')}
          </span>
        )}
        {busy && (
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
    </div>
  );
}

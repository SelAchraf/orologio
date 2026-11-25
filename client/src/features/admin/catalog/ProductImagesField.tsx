import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Undo2, X } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import type { AdminProduct } from '@/types/admin';
import { Label, Select } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import type { ActionMessage } from '../useAction';
import { MAX_BYTES, TYPES } from './form';
import {
  activeImages,
  moveImage,
  newDraftImage,
  removeImage,
  restoreImage,
  setImageVariant,
  type DraftImage,
} from './imageDraft';
import { cdnImage } from '@/lib/image';

/** Mirrors the server limits (D-012); the server validates again, including file content. */
export const MAX_IMAGES = 12;

const tileButton =
  'flex h-10 flex-1 items-center justify-center text-forest transition-colors hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent';

/**
 * Product images: drop or pick files, thumbnails, drag (or arrow buttons) to reorder, remove,
 * and the variant the selected image shows (D-029).
 *
 * Nothing is sent from here (D-035): every change edits the `images` draft, which mixes saved
 * images and new files. The page sends the draft when its Save (or Create) button is pressed.
 * `variants` is null on the create page, where no variant is saved yet to link an image to.
 */
export function ProductImagesField({
  images,
  onChange,
  variants,
  disabled,
}: {
  images: DraftImage[];
  onChange: (images: DraftImage[]) => void;
  variants: AdminProduct['variants'] | null;
  /** True while the page saves. */
  disabled: boolean;
}) {
  const { locale } = useLocale();
  const t = useT();
  const inputId = useId();
  const [msg, setMsg] = useState<ActionMessage>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [fileOver, setFileOver] = useState(false);
  const busy = disabled;

  // Release the previews of files still in the draft when the page closes.
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(() => () => imagesRef.current.forEach((i) => i.file && URL.revokeObjectURL(i.url)), []);

  const active = activeImages(images);
  const count = active.length;
  const full = count >= MAX_IMAGES;
  const selectedIndex = active.findIndex((tile) => tile.key === selected);
  const selectedTile = selectedIndex >= 0 ? active[selectedIndex] : undefined;

  function addFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const valid = files.filter((f) => TYPES.includes(f.type) && f.size <= MAX_BYTES);
    const accepted = valid.slice(0, Math.max(0, MAX_IMAGES - count));
    if (valid.length < files.length) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'imageInvalid') });
    } else if (accepted.length < valid.length) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'imageLimit') });
    } else {
      setMsg(null);
    }
    if (accepted.length) onChange([...images, ...accepted.map(newDraftImage)]);
  }

  function reorder(from: number, to: number) {
    onChange(moveImage(images, from, to));
  }

  function remove(tile: DraftImage) {
    if (selected === tile.key) setSelected(null);
    if (tile.file) URL.revokeObjectURL(tile.url);
    onChange(removeImage(images, tile.key));
  }

  const variantName = (id: string | null | undefined) => {
    const variant = id ? variants?.find((v) => v.id === id) : undefined;
    return variant ? pick(variant, 'name', locale) : null;
  };

  // Files dropped anywhere on the card are added; tiles dragged within the grid are reordered.
  function hasFiles(e: DragEvent) {
    return e.dataTransfer.types.includes('Files');
  }
  function onCardDragOver(e: DragEvent<HTMLElement>) {
    if (!hasFiles(e) || full || busy) return;
    e.preventDefault();
    setFileOver(true);
  }
  function onCardDragLeave(e: DragEvent<HTMLElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFileOver(false);
  }
  function onCardDrop(e: DragEvent<HTMLElement>) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    setFileOver(false);
    if (!full && !busy) addFiles(e.dataTransfer.files);
  }
  function endTileDrag() {
    setDragKey(null);
    setOverKey(null);
  }

  return (
    <section
      className="@container border border-line bg-white p-6"
      aria-labelledby="images-title"
      onDragOver={onCardDragOver}
      onDragLeave={onCardDragLeave}
      onDrop={onCardDrop}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="images-title" className="font-display text-2xl text-forest">
          {t('adminCatalog', 'images')}
        </h2>
        <span className="text-sm text-muted tabular-nums">
          {t('adminCatalog', 'imagesCount', { count, max: MAX_IMAGES })}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">
        {t('adminCatalog', variants ? 'imagesHintEdit' : 'imagesHintNew')}
      </p>

      {images.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 @sm:grid-cols-3">
          {images.map((tile) => {
            const index = active.indexOf(tile);
            if (tile.removed) {
              return (
                <li key={tile.key} className="flex flex-col border border-dashed border-line">
                  <span className="relative block aspect-4/5 w-full overflow-hidden bg-ivory">
                    <img
                      src={cdnImage(tile.url, 320)}
                      alt=""
                      draggable={false}
                      loading="lazy"
                      className="size-full object-cover opacity-30 grayscale"
                    />
                    <span className="absolute inset-s-2 top-2 border border-line bg-white px-2 py-0.5 text-[11px] tracking-wider text-danger uppercase">
                      {t('adminCatalog', 'imageRemovedBadge')}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={`${tileButton} gap-2 border-t border-line text-sm`}
                    onClick={() => onChange(restoreImage(images, tile.key))}
                    disabled={busy || full}
                  >
                    <Undo2 className="size-4" aria-hidden="true" />
                    {t('adminCatalog', 'imageRestore')}
                  </button>
                </li>
              );
            }
            const isSelected = tile.key === selected;
            return (
              <li
                key={tile.key}
                draggable={!busy}
                onDragStart={(e) => {
                  setDragKey(tile.key);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', tile.key);
                }}
                onDragOver={(e) => {
                  if (!dragKey) return;
                  e.preventDefault();
                  setOverKey(tile.key);
                }}
                onDrop={(e) => {
                  if (!dragKey) return;
                  e.preventDefault();
                  e.stopPropagation();
                  reorder(
                    active.findIndex((x) => x.key === dragKey),
                    index,
                  );
                  endTileDrag();
                }}
                onDragEnd={endTileDrag}
                className={`flex flex-col border bg-white transition-[border-color,opacity] ${
                  isSelected || (overKey === tile.key && dragKey !== tile.key)
                    ? 'border-forest'
                    : 'border-line'
                } ${dragKey === tile.key ? 'opacity-40' : ''} ${busy ? '' : 'cursor-grab active:cursor-grabbing'}`}
              >
                <button
                  type="button"
                  onClick={() => setSelected(isSelected ? null : tile.key)}
                  // Selecting opens the version link, which needs saved variants.
                  disabled={!variants}
                  aria-pressed={variants ? isSelected : undefined}
                  aria-label={t('adminCatalog', 'imageSelect', { n: index + 1 })}
                  className="relative block aspect-4/5 w-full overflow-hidden bg-ivory disabled:cursor-[inherit]"
                >
                  <img
                    src={cdnImage(tile.url, 320)}
                    alt=""
                    draggable={false}
                    loading="lazy"
                    className={`size-full object-cover transition-opacity ${busy && tile.file ? 'opacity-40' : ''}`}
                  />
                  {index === 0 && (
                    <span className="absolute inset-s-2 top-2 bg-forest px-2 py-0.5 text-[11px] tracking-wider text-ivory uppercase">
                      {t('adminCatalog', 'imageMain')}
                    </span>
                  )}
                  {tile.file && variants && (
                    <span className="absolute inset-e-2 top-2 border border-line bg-white/95 px-2 py-0.5 text-[11px] tracking-wider text-forest uppercase">
                      {t('adminCatalog', 'imageNewBadge')}
                    </span>
                  )}
                  {variantName(tile.variantId) && (
                    <span className="absolute inset-x-2 bottom-2 truncate border border-line bg-white/95 px-2 py-0.5 text-start text-[11px] text-charcoal">
                      {variantName(tile.variantId)}
                    </span>
                  )}
                </button>
                <div className="flex divide-x divide-line border-t border-line rtl:divide-x-reverse">
                  <button
                    type="button"
                    className={tileButton}
                    onClick={() => reorder(index, index - 1)}
                    disabled={busy || index === 0}
                    aria-label={t('adminCatalog', 'imageMoveEarlier', { n: index + 1 })}
                    title={t('adminCatalog', 'imageMoveEarlier', { n: index + 1 })}
                  >
                    <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={tileButton}
                    onClick={() => reorder(index, index + 1)}
                    disabled={busy || index === active.length - 1}
                    aria-label={t('adminCatalog', 'imageMoveLater', { n: index + 1 })}
                    title={t('adminCatalog', 'imageMoveLater', { n: index + 1 })}
                  >
                    <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`${tileButton} hover:text-danger`}
                    onClick={() => remove(tile)}
                    disabled={busy}
                    aria-label={t('adminCatalog', 'imageRemove', { n: index + 1 })}
                    title={t('adminCatalog', 'imageRemove', { n: index + 1 })}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <label
        htmlFor={inputId}
        className={`mt-4 flex flex-col items-center justify-center gap-1.5 border border-dashed px-4 py-6 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-forest ${
          full || busy
            ? 'cursor-not-allowed border-line opacity-50'
            : fileOver
              ? 'cursor-copy border-forest bg-champagne-soft/40'
              : 'cursor-pointer border-line hover:border-forest'
        }`}
      >
        <ImagePlus className="size-6 text-forest" aria-hidden="true" />
        <span className="text-sm font-medium text-forest">
          {t('adminCatalog', full ? 'imageLimit' : 'imageDrop')}
        </span>
        <span id={`${inputId}-hint`} className="text-xs text-muted">
          {t('adminCatalog', 'imageHint')}
        </span>
        <input
          id={inputId}
          type="file"
          multiple
          accept={TYPES.join(',')}
          className="sr-only"
          aria-describedby={`${inputId}-hint`}
          disabled={full || busy}
          onChange={(e) => {
            addFiles(e.currentTarget.files);
            e.currentTarget.value = '';
          }}
        />
      </label>

      {msg && (
        <div className="mt-3">
          <Notice kind={msg.kind}>{msg.text}</Notice>
        </div>
      )}

      {variants && selectedTile && (
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-forest">
            {t('adminCatalog', 'imageAltTitle', { n: selectedIndex + 1 })}
          </h3>
          <div className="mt-3">
            <Label htmlFor={`image-variant-${selectedTile.key}`}>
              {t('adminCatalog', 'imageVariant')}
            </Label>
            <Select
              key={`${selectedTile.key}-${selectedTile.variantId ?? ''}`}
              id={`image-variant-${selectedTile.key}`}
              defaultValue={selectedTile.variantId ?? ''}
              disabled={busy}
              aria-describedby={`image-variant-${selectedTile.key}-hint`}
              onChange={(e) =>
                onChange(setImageVariant(images, selectedTile.key, e.currentTarget.value || null))
              }
            >
              <option value="">{t('adminCatalog', 'imageVariantAll')}</option>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {pick(v, 'name', locale)}
                  {v.isActive ? '' : ` (${t('adminCatalog', 'inactive')})`}
                </option>
              ))}
            </Select>
            <p id={`image-variant-${selectedTile.key}-hint`} className="mt-1 text-xs text-muted">
              {t('adminCatalog', 'imageVariantHint')}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

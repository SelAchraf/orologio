import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, X } from 'lucide-react';
import { useT } from '@/lib/i18n';
import {
  deleteProductImage,
  reorderProductImages,
  updateProductImage,
  uploadProductImage,
} from '@/services/admin';
import type { AdminProduct } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '../useAction';
import { MAX_BYTES, TYPES, text } from './form';

/** Mirrors the server limits (D-012); the server validates again, including file content. */
export const MAX_IMAGES = 12;

/** An image picked on the create page, uploaded once the product exists. */
export interface StagedImage {
  key: string;
  file: File;
  /** Object URL for the preview; revoked when the image is removed or the page closes. */
  url: string;
  altFr: string;
  altAr: string;
}

interface Tile {
  key: string;
  url: string;
  altFr: string;
  altAr: string;
}

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

const tileButton =
  'flex h-10 flex-1 items-center justify-center text-forest transition-colors hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent';

/**
 * Product images: drop or pick files, thumbnails, drag (or arrow buttons) to reorder, remove,
 * and alt texts for the selected image.
 *
 * With a `product`, every change is sent at once through the image endpoints. Without one (create
 * page) the files are only staged in `staged`; the page uploads them in this order after creating
 * the product.
 */
export function ProductImagesField({
  product,
  staged,
  onStagedChange,
  onChanged,
}: {
  product: AdminProduct | null;
  staged: StagedImage[];
  onStagedChange: (images: StagedImage[]) => void;
  onChanged: () => void;
}) {
  const t = useT();
  const inputId = useId();
  const { msg, setMsg, busy, run } = useAction();
  const [selected, setSelected] = useState<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [fileOver, setFileOver] = useState(false);
  // Previews of files being uploaded to an existing product.
  const [uploading, setUploading] = useState<Tile[]>([]);
  // Order shown while a reorder request runs; ignored once the product data is refreshed.
  const [pendingOrder, setPendingOrder] = useState<{ base: unknown; ids: string[] } | null>(null);

  // Release staged previews when the page closes.
  const stagedRef = useRef(staged);
  useEffect(() => {
    stagedRef.current = staged;
  }, [staged]);
  useEffect(() => () => stagedRef.current.forEach((s) => URL.revokeObjectURL(s.url)), []);

  let tiles: Tile[];
  if (product) {
    const images =
      pendingOrder && pendingOrder.base === product.images
        ? pendingOrder.ids
            .map((id) => product.images.find((i) => i.id === id))
            .filter((i) => i !== undefined)
        : product.images;
    tiles = images.map((i) => ({
      key: i.id,
      url: i.url,
      altFr: i.altFr ?? '',
      altAr: i.altAr ?? '',
    }));
  } else {
    tiles = staged;
  }
  const count = tiles.length + uploading.length;
  const full = count >= MAX_IMAGES;
  const selectedIndex = tiles.findIndex((tile) => tile.key === selected);
  const selectedTile = selectedIndex >= 0 ? tiles[selectedIndex] : undefined;
  const errors = { error: t('admin', 'saveError') };

  async function addFiles(list: FileList | null) {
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
    if (!accepted.length) return;

    if (!product) {
      onStagedChange([
        ...staged,
        ...accepted.map((file) => ({
          key: crypto.randomUUID(),
          file,
          url: URL.createObjectURL(file),
          altFr: '',
          altAr: '',
        })),
      ]);
      return;
    }

    const previews = accepted.map((file) => ({
      key: crypto.randomUUID(),
      url: URL.createObjectURL(file),
      altFr: '',
      altAr: '',
    }));
    setUploading(previews);
    const keepMsg = accepted.length < files.length;
    const ok = await run(
      async () => {
        for (const file of accepted) await uploadProductImage(product.id, file, {});
      },
      {
        error: t('adminCatalog', 'imageInvalid'),
        conflict: t('adminCatalog', 'imageLimit'),
        unavailable: t('adminCatalog', 'uploadsUnavailable'),
      },
    );
    previews.forEach((p) => URL.revokeObjectURL(p.url));
    setUploading([]);
    if (ok && keepMsg) setMsg({ kind: 'error', text: t('adminCatalog', 'imageInvalid') });
    onChanged();
  }

  async function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= tiles.length) return;
    if (!product) {
      onStagedChange(move(staged, from, to));
      return;
    }
    const ids = move(
      tiles.map((tile) => tile.key),
      from,
      to,
    );
    setPendingOrder({ base: product.images, ids });
    const ok = await run(() => reorderProductImages(product.id, ids), errors);
    if (ok) onChanged();
    else setPendingOrder(null);
  }

  async function remove(tile: Tile) {
    if (selected === tile.key) setSelected(null);
    if (!product) {
      URL.revokeObjectURL(tile.url);
      onStagedChange(staged.filter((s) => s.key !== tile.key));
      return;
    }
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    if (await run(() => deleteProductImage(product.id, tile.key), errors)) onChanged();
  }

  function setStagedAlt(key: string, field: 'altFr' | 'altAr', value: string) {
    onStagedChange(staged.map((s) => (s.key === key ? { ...s, [field]: value } : s)));
  }

  async function saveAlt(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!product || !selectedTile) return;
    const form = new FormData(e.currentTarget);
    const ok = await run(
      () =>
        updateProductImage(product.id, selectedTile.key, {
          altFr: text(form, 'altFr') || null,
          altAr: text(form, 'altAr') || null,
        }),
      { ...errors, success: t('admin', 'saved') },
    );
    if (ok) onChanged();
  }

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
    if (!full && !busy) void addFiles(e.dataTransfer.files);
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
        {t('adminCatalog', product ? 'imagesHintEdit' : 'imagesHintNew')}
      </p>

      {count > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 @sm:grid-cols-3">
          {tiles.map((tile, index) => {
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
                  void reorder(
                    tiles.findIndex((x) => x.key === dragKey),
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
                  aria-pressed={isSelected}
                  aria-label={t('adminCatalog', 'imageSelect', { n: index + 1 })}
                  className="relative block aspect-4/5 w-full overflow-hidden bg-ivory"
                >
                  <img
                    src={tile.url}
                    alt=""
                    draggable={false}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                  {index === 0 && (
                    <span className="absolute inset-s-2 top-2 bg-forest px-2 py-0.5 text-[11px] tracking-wider text-ivory uppercase">
                      {t('adminCatalog', 'imageMain')}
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
                    disabled={busy || index === tiles.length - 1}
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
          {uploading.map((tile) => (
            <li key={tile.key} className="flex flex-col border border-line" aria-hidden="true">
              <span className="relative block aspect-4/5 w-full overflow-hidden bg-ivory">
                <img src={tile.url} alt="" className="size-full object-cover opacity-40" />
                <span className="absolute inset-0 m-auto size-6 animate-spin rounded-full border-2 border-forest border-t-transparent" />
              </span>
              <span className="h-10 border-t border-line" />
            </li>
          ))}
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
          {busy && uploading.length
            ? t('adminCatalog', 'uploading')
            : t('adminCatalog', full ? 'imageLimit' : 'imageDrop')}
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
            void addFiles(e.currentTarget.files);
            e.currentTarget.value = '';
          }}
        />
      </label>

      {msg && (
        <div className="mt-3">
          <Notice kind={msg.kind}>{msg.text}</Notice>
        </div>
      )}

      {selectedTile && (
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-forest">
            {t('adminCatalog', 'imageAltTitle', { n: selectedIndex + 1 })}
          </h3>
          <p className="mt-1 text-xs text-muted">{t('adminCatalog', 'imageAltHint')}</p>
          {product ? (
            <form key={selectedTile.key} onSubmit={saveAlt} className="mt-3 grid gap-3">
              <AltInputs tile={selectedTile} />
              <div>
                <Button type="submit" variant="secondary" loading={busy} className="px-4 py-2">
                  {t('adminCatalog', 'imageAltSave')}
                </Button>
              </div>
            </form>
          ) : (
            <div className="mt-3 grid gap-3">
              <AltInputs
                tile={selectedTile}
                onChange={(field, value) => setStagedAlt(selectedTile.key, field, value)}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Alt text inputs: uncontrolled for a saved image (sent by its form), controlled for a staged one. */
function AltInputs({
  tile,
  onChange,
}: {
  tile: Tile;
  onChange?: (field: 'altFr' | 'altAr', value: string) => void;
}) {
  const t = useT();
  const value = (field: 'altFr' | 'altAr') =>
    onChange
      ? {
          value: tile[field],
          onChange: (e: { target: { value: string } }) => onChange(field, e.target.value),
        }
      : { defaultValue: tile[field] };
  return (
    <>
      <div>
        <Label htmlFor={`alt-fr-${tile.key}`}>{t('adminCatalog', 'altFr')}</Label>
        <Input
          id={`alt-fr-${tile.key}`}
          name="altFr"
          maxLength={200}
          placeholder={t('adminCatalog', 'altFrPlaceholder')}
          {...value('altFr')}
        />
      </div>
      <div>
        <Label htmlFor={`alt-ar-${tile.key}`}>{t('adminCatalog', 'altAr')}</Label>
        <Input
          id={`alt-ar-${tile.key}`}
          name="altAr"
          dir="rtl"
          maxLength={200}
          placeholder={t('adminCatalog', 'altArPlaceholder')}
          {...value('altAr')}
        />
      </div>
    </>
  );
}

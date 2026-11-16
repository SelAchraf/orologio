import type { FormEvent } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useT } from '@/lib/i18n';
import {
  deleteProductImage,
  reorderProductImages,
  updateProductImage,
  uploadProductImage,
} from '@/services/admin';
import type { ProductImage } from '@/types/catalog';
import type { AdminProduct } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '../useAction';
import { text } from './form';

/** Mirrors the server limits (D-012); the server validates again, including file content. */
const MAX_IMAGES = 12;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

function ImageRow({
  product,
  image,
  index,
  onChanged,
}: {
  product: AdminProduct;
  image: ProductImage;
  index: number;
  onChanged: () => void;
}) {
  const t = useT();
  const { msg, busy, run } = useAction();
  const errors = { error: t('admin', 'saveError') };
  const last = index === product.images.length - 1;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const ok = await run(
      () =>
        updateProductImage(product.id, image.id, {
          altFr: text(form, 'altFr') || null,
          altAr: text(form, 'altAr') || null,
        }),
      { ...errors, success: t('admin', 'saved') },
    );
    if (ok) onChanged();
  }

  async function move(delta: -1 | 1) {
    const ids = product.images.map((i) => i.id);
    const target = index + delta;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    if (await run(() => reorderProductImages(product.id, ids), errors)) onChanged();
  }

  async function remove() {
    if (!window.confirm(t('adminCatalog', 'confirmDelete'))) return;
    if (await run(() => deleteProductImage(product.id, image.id), errors)) onChanged();
  }

  const arrow = 'border border-line p-2 hover:border-forest disabled:opacity-40';
  return (
    <li className="flex flex-col gap-4 py-5 sm:flex-row">
      <img
        src={image.url}
        alt={image.altFr ?? ''}
        className="aspect-[4/5] w-28 shrink-0 bg-ivory object-cover"
        loading="lazy"
      />
      <form onSubmit={save} className="grid flex-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`img-${image.id}-fr`}>{t('adminCatalog', 'altFr')}</Label>
          <Input
            id={`img-${image.id}-fr`}
            name="altFr"
            defaultValue={image.altFr ?? ''}
            maxLength={200}
          />
        </div>
        <div>
          <Label htmlFor={`img-${image.id}-ar`}>{t('adminCatalog', 'altAr')}</Label>
          <Input
            id={`img-${image.id}-ar`}
            name="altAr"
            dir="rtl"
            defaultValue={image.altAr ?? ''}
            maxLength={200}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" variant="secondary" loading={busy} className="px-4 py-2">
            {t('admin', 'save')}
          </Button>
          <button
            type="button"
            className={arrow}
            onClick={() => move(-1)}
            disabled={busy || index === 0}
            aria-label={t('adminCatalog', 'moveUp')}
          >
            <ArrowUp className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={arrow}
            onClick={() => move(1)}
            disabled={busy || last}
            aria-label={t('adminCatalog', 'moveDown')}
          >
            <ArrowDown className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="text-sm text-muted hover:text-danger disabled:opacity-50"
          >
            {t('adminCatalog', 'delete')}
          </button>
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        </div>
      </form>
    </li>
  );
}

/** Product images: upload (validated server-side, stored in Cloudinary), alt texts, order, delete. */
export function ImagesEditor({
  product,
  onChanged,
}: {
  product: AdminProduct;
  onChanged: () => void;
}) {
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();
  const full = product.images.length >= MAX_IMAGES;

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const file = form.get('image');
    if (!(file instanceof File) || !TYPES.includes(file.type) || file.size > MAX_BYTES) {
      setMsg({ kind: 'error', text: t('adminCatalog', 'imageInvalid') });
      return;
    }
    const ok = await run(
      () =>
        uploadProductImage(product.id, file, {
          altFr: text(form, 'altFr'),
          altAr: text(form, 'altAr'),
        }),
      {
        success: t('admin', 'saved'),
        error: t('adminCatalog', 'imageInvalid'),
        conflict: t('adminCatalog', 'imageLimit'),
        unavailable: t('adminCatalog', 'uploadsUnavailable'),
      },
    );
    if (ok) {
      formEl.reset();
      onChanged();
    }
  }

  return (
    <section className="border border-line bg-white p-6" aria-labelledby="images-title">
      <h2 id="images-title" className="font-display text-2xl text-forest">
        {t('adminCatalog', 'images')}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {t('adminCatalog', 'imagesCount', { count: product.images.length, max: MAX_IMAGES })}
      </p>

      {product.images.length === 0 ? (
        <p className="mt-4 border border-dashed border-line p-6 text-center text-sm text-muted">
          {t('adminCatalog', 'noImages')}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {product.images.map((image, index) => (
            <ImageRow
              key={image.id}
              product={product}
              image={image}
              index={index}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}

      <form onSubmit={upload} className="mt-4 grid gap-3 border-t border-line pt-5 sm:grid-cols-3">
        <div>
          <Label htmlFor="image-file">{t('adminCatalog', 'imageFile')}</Label>
          <input
            id="image-file"
            name="image"
            type="file"
            accept={TYPES.join(',')}
            required
            disabled={full}
            className="block w-full text-sm file:me-3 file:border file:border-forest file:bg-transparent file:px-3 file:py-2 file:text-sm file:text-forest"
          />
        </div>
        <div>
          <Label htmlFor="image-alt-fr">{t('adminCatalog', 'altFr')}</Label>
          <Input id="image-alt-fr" name="altFr" maxLength={200} disabled={full} />
        </div>
        <div>
          <Label htmlFor="image-alt-ar">{t('adminCatalog', 'altAr')}</Label>
          <Input id="image-alt-ar" name="altAr" dir="rtl" maxLength={200} disabled={full} />
        </div>
        <p className="text-xs text-muted sm:col-span-3">{t('adminCatalog', 'imageHint')}</p>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
          <Button type="submit" variant="secondary" loading={busy} disabled={full}>
            {busy ? t('adminCatalog', 'uploading') : t('adminCatalog', 'upload')}
          </Button>
          {full && <Notice kind="info">{t('adminCatalog', 'imageLimit')}</Notice>}
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        </div>
      </form>
    </section>
  );
}

import { useState } from 'react';
import { pick, useLocale, useT } from '@/lib/i18n';
import type { ProductImage } from '@/types/catalog';

export function ProductGallery({
  images,
  productName,
}: {
  images: ProductImage[];
  productName: string;
}) {
  const { locale } = useLocale();
  const t = useT();
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];

  if (!current) {
    return (
      <div className="flex aspect-4/5 items-center justify-center bg-white text-muted">
        {t('product', 'noImage')}
      </div>
    );
  }

  return (
    <div className="space-y-3" role="group" aria-label={t('product', 'gallery')}>
      <div className="aspect-4/5 overflow-hidden bg-white">
        <img
          src={current.url}
          alt={pick(current, 'alt', locale) ?? productName}
          fetchPriority="high"
          decoding="async"
          className="size-full object-cover"
        />
      </div>
      {images.length > 1 && (
        <ul className="flex gap-3 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={t('product', 'imageOf', { index: i + 1, total: images.length })}
                aria-current={i === index ? 'true' : undefined}
                className={`block size-20 overflow-hidden border bg-white transition-[border-color,opacity] duration-200 ${i === index ? 'border-forest ring-1 ring-forest' : 'border-line opacity-75 hover:border-muted hover:opacity-100'}`}
              >
                <img src={img.url} alt="" className="size-full object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

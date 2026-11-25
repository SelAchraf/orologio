import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type TouchEvent,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import type { ProductImage } from '@/types/catalog';
import { cdnImage, responsiveImage } from '@/lib/image';

/** Magnifier: lens diameter in px and how much it enlarges the picture under it. */
const LENS = 180;
const ZOOM = 2.5;
/** A horizontal swipe shorter than this is treated as a tap or a scroll, not a change of image. */
const SWIPE_MIN = 40;

const arrowButton =
  'absolute top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center border border-line bg-ivory/90 text-forest transition-[background-color,border-color,opacity] duration-200 hover:border-forest hover:bg-ivory sm:opacity-80 sm:group-hover:opacity-100 sm:focus-visible:opacity-100';

/**
 * True only for an actual mouse. Touch and pen input report their own pointer type, so phones,
 * tablets and touch laptops (when touched) never get the lens.
 */
function canMagnify(e: PointerEvent) {
  return e.pointerType === 'mouse';
}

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
  const count = images.length;

  const frame = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const frameRequest = useRef(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Wraps around in both directions: after the last image comes the first, and the reverse.
  const go = (step: 1 | -1) => setIndex((i) => (i + step + count) % count);
  // "Next" points to the reading end: right in French, left in Arabic.
  const forward: 1 | -1 = locale === 'ar' ? -1 : 1;
  const back: 1 | -1 = forward === 1 ? -1 : 1;

  // A lens update still queued when the gallery goes away is dropped.
  useEffect(() => () => cancelAnimationFrame(frameRequest.current), []);

  function hideLens() {
    cancelAnimationFrame(frameRequest.current);
    if (lens.current) lens.current.style.opacity = '0';
  }

  /*
   * The lens is moved directly on its element, at most once per frame, so following the mouse never
   * re-renders the page. It maps the cursor through the object-cover crop to the real image pixels.
   */
  function moveLens(e: PointerEvent<HTMLDivElement>) {
    if (!canMagnify(e) || (e.target as HTMLElement).closest('button')) return hideLens();
    const { clientX, clientY } = e;
    cancelAnimationFrame(frameRequest.current);
    frameRequest.current = requestAnimationFrame(() => {
      const box = frame.current?.getBoundingClientRect();
      const img = picture.current;
      const el = lens.current;
      if (!box || !img || !el || !img.naturalWidth) return;
      const x = clientX - box.left;
      const y = clientY - box.top;
      const cover = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
      const w = img.naturalWidth * cover;
      const h = img.naturalHeight * cover;
      const left = (box.width - w) / 2;
      const top = (box.height - h) / 2;
      el.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      el.style.backgroundSize = `${w * ZOOM}px ${h * ZOOM}px`;
      el.style.backgroundPosition = `${-((x - left) * ZOOM - LENS / 2)}px ${-((y - top) * ZOOM - LENS / 2)}px`;
      el.style.transform = `translate3d(${x - LENS / 2}px, ${y - LENS / 2}px, 0)`;
      el.style.opacity = '1';
    });
  }

  function onTouchStart(e: TouchEvent) {
    const touch = e.touches[0];
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function onTouchEnd(e: TouchEvent) {
    const start = touchStart.current;
    const touch = e.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch || count < 2) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy)) return;
    // Swiping towards the reading start brings the next image, as on a page turn.
    go(dx < 0 ? forward : back);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (count < 2) return;
    if (e.key === 'ArrowRight') go(forward);
    else if (e.key === 'ArrowLeft') go(back);
  }

  if (!current) {
    return (
      <div className="flex aspect-4/5 items-center justify-center bg-white text-muted">
        {t('product', 'noImage')}
      </div>
    );
  }

  return (
    <div
      className="space-y-3"
      role="group"
      aria-label={t('product', 'gallery')}
      onKeyDown={onKeyDown}
    >
      <div
        ref={frame}
        className="group relative aspect-4/5 touch-pan-y overflow-hidden bg-white select-none"
        onPointerMove={moveLens}
        onPointerLeave={hideLens}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <img
          ref={picture}
          key={current.id}
          // The magnifier enlarges whichever copy the browser picked (currentSrc), so offer up to 1600 px.
          {...responsiveImage(current.url, '(min-width: 1024px) 50vw, 100vw', 1600, 480)}
          alt={pick(current, 'alt', locale) ?? productName}
          fetchPriority="high"
          decoding="async"
          draggable={false}
          className="size-full animate-[gallery-fade_300ms_ease-out] object-cover sm:cursor-crosshair"
        />

        {/* Magnifier lens; purely visual, hidden from assistive tech. */}
        <div
          ref={lens}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 rounded-full border border-white bg-white bg-no-repeat opacity-0 shadow-lift ring-1 ring-line transition-opacity duration-150"
          style={{ width: LENS, height: LENS }}
        />

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t('product', 'previousImage')}
              className={`${arrowButton} inset-s-3`}
            >
              <ChevronLeft className="size-5 rtl:-scale-x-100" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t('product', 'nextImage')}
              className={`${arrowButton} inset-e-3`}
            >
              <ChevronRight className="size-5 rtl:-scale-x-100" aria-hidden="true" />
            </button>
            <p
              className="absolute inset-e-3 bottom-3 bg-ivory/90 px-2 py-0.5 text-xs text-charcoal tabular-nums"
              aria-live="polite"
            >
              {/* LTR so Arabic reads "1 / 3", not the mirrored "3 / 1". */}
              <span aria-hidden="true" dir="ltr">
                {index + 1} / {count}
              </span>
              <span className="sr-only">
                {t('product', 'imageOf', { index: index + 1, total: count })}
              </span>
            </p>
          </>
        )}
      </div>
      {count > 1 && (
        <ul className="flex gap-3 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={t('product', 'imageOf', { index: i + 1, total: count })}
                aria-current={i === index ? 'true' : undefined}
                className={`block size-20 overflow-hidden border bg-white transition-[border-color,opacity] duration-200 ${i === index ? 'border-forest ring-1 ring-forest' : 'border-line opacity-75 hover:border-muted hover:opacity-100'}`}
              >
                <img
                  src={cdnImage(img.url, 160)}
                  alt=""
                  className="size-full object-cover"
                  loading="lazy"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

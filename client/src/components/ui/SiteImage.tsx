import { siteImages, type SiteImageName } from '@/lib/site-images';

/**
 * One of the storefront's own photographs from /public/images (see IMAGE_PLAN.md).
 * Always renders with its real width and height so the layout never shifts while it
 * loads, and with a srcset so phones download a small file. Lazy by default; pass
 * `priority` only for an image visible as soon as the page opens.
 *
 * `sizes` tells the browser how wide the image is drawn, e.g. "(min-width: 1024px) 40vw, 100vw".
 * Pass alt="" for an image that is decoration only.
 */
export function SiteImage({
  name,
  alt,
  sizes,
  priority = false,
  className = '',
  onLoad,
  onError,
}: {
  name: SiteImageName;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  /** For an entrance that waits until the photograph is ready. */
  onLoad?: () => void;
  onError?: () => void;
}) {
  const { width, height, widths } = siteImages[name];
  return (
    <img
      src={`/images/${name}-${widths[widths.length - 1]}.webp`}
      srcSet={widths.map((w) => `/images/${name}-${w}.webp ${w}w`).join(', ')}
      sizes={sizes}
      width={width}
      height={height}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      className={className}
      onLoad={onLoad}
      onError={onError}
    />
  );
}

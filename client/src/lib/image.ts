/**
 * Cloudinary delivery (D-047): the stored URL is the original upload, often a large PNG or JPEG.
 * These helpers ask Cloudinary for a resized copy in the best format the browser accepts
 * (`f_auto`: AVIF or WebP) at automatic quality (`q_auto`), never enlarged (`c_limit`).
 * Any other URL (local files, previews of files being uploaded) is returned unchanged.
 */

const UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

/** Widths offered in `srcset`; Cloudinary caches each one after the first request. */
export const IMAGE_WIDTHS = [160, 320, 480, 640, 960, 1280, 1600] as const;

export function isCloudinary(url: string): boolean {
  return UPLOAD.test(url);
}

/** The image at most `width` CSS pixels wide, in AVIF/WebP at automatic quality. */
export function cdnImage(url: string, width: number): string {
  const m = UPLOAD.exec(url);
  if (!m) return url;
  return `${m[1]}f_auto,q_auto,c_limit,w_${Math.round(width)}/${m[2]}`;
}

/** `srcset` from `minWidth` up to `maxWidth`, or undefined for non-Cloudinary URLs. */
export function cdnSrcSet(url: string, maxWidth: number, minWidth = 0): string | undefined {
  if (!isCloudinary(url)) return undefined;
  const widths = IMAGE_WIDTHS.filter((w) => w >= minWidth && w <= maxWidth);
  return widths.map((w) => `${cdnImage(url, w)} ${w}w`).join(', ');
}

/** `src`, `srcSet` and `sizes` for an `<img>`; `src` is the largest offered width. */
export function responsiveImage(url: string, sizes: string, maxWidth: number, minWidth = 0) {
  return {
    src: cdnImage(url, maxWidth),
    srcSet: cdnSrcSet(url, maxWidth, minWidth),
    sizes: isCloudinary(url) ? sizes : undefined,
  };
}

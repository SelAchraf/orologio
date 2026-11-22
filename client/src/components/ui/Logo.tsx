/**
 * The OROLOGIO wordmark (or its "Ŏ" mark alone), drawn from the transparent PNGs in
 * `public/brand/`. `forest` is for light backgrounds, `champagne` / `ivory` for dark ones.
 * Size it by height (e.g. `h-8`); the width follows the artwork's ratio.
 */
export function Logo({
  variant = 'forest',
  mark = false,
  className = '',
  alt = 'OROLOGIO',
}: {
  variant?: 'forest' | 'champagne' | 'ivory';
  /** Only the "Ŏ" glyph, for tight spaces such as the collapsed admin rail. */
  mark?: boolean;
  className?: string;
  /** Empty when the surrounding link or heading already names the store. */
  alt?: string;
}) {
  const [width, height] = mark ? [164, 175] : [818, 224];
  return (
    <img
      src={`/brand/orologio-${mark ? 'mark' : 'logo'}-${variant}.png`}
      width={width}
      height={height}
      alt={alt}
      draggable={false}
      className={`block w-auto select-none ${className}`}
    />
  );
}

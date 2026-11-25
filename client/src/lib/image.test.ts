import { describe, expect, it } from 'vitest';
import { cdnImage, cdnSrcSet, responsiveImage } from './image';

const URL_ = 'https://res.cloudinary.com/demo/image/upload/v1795354189/orologio/products/p1/01.png';

describe('cdnImage', () => {
  it('inserts resize, format and quality after /upload/', () => {
    expect(cdnImage(URL_, 640)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_640/v1795354189/orologio/products/p1/01.png',
    );
  });

  it('leaves other URLs unchanged', () => {
    for (const url of [
      '/images/hero-home-1280.webp',
      'blob:http://localhost/abc',
      'https://example.com/a.png',
    ]) {
      expect(cdnImage(url, 640)).toBe(url);
    }
  });
});

describe('cdnSrcSet', () => {
  it('lists the widths within the range', () => {
    expect(cdnSrcSet(URL_, 480, 320)).toBe(
      [320, 480].map((w) => `${cdnImage(URL_, w)} ${w}w`).join(', '),
    );
  });

  it('is undefined for non-Cloudinary URLs', () => {
    expect(cdnSrcSet('/images/a.webp', 960)).toBeUndefined();
    expect(responsiveImage('/images/a.webp', '50vw', 960)).toEqual({
      src: '/images/a.webp',
      srcSet: undefined,
      sizes: undefined,
    });
  });
});

import { describe, expect, it } from 'vitest';
import { imagesForVariant } from './variant-images';

const img = (id: string, variantId?: string | null) => ({ id, variantId });
const ids = (list: { id: string }[]) => list.map((i) => i.id);

describe('imagesForVariant', () => {
  const images = [
    img('shared-1', null),
    img('steel-1', 'steel'),
    img('leather-1', 'leather'),
    img('shared-2', null),
    img('steel-2', 'steel'),
  ];

  it("puts the variant's own images first, then shared ones, and hides other variants", () => {
    expect(ids(imagesForVariant(images, 'steel'))).toEqual([
      'steel-1',
      'steel-2',
      'shared-1',
      'shared-2',
    ]);
    expect(ids(imagesForVariant(images, 'leather'))).toEqual(['leather-1', 'shared-1', 'shared-2']);
  });

  it('shows the shared images when the variant has none of its own', () => {
    expect(ids(imagesForVariant(images, 'gold'))).toEqual(['shared-1', 'shared-2']);
  });

  it('shows every image when there are neither own nor shared images', () => {
    const onlyOthers = [img('steel-1', 'steel'), img('leather-1', 'leather')];
    expect(ids(imagesForVariant(onlyOthers, 'gold'))).toEqual(['steel-1', 'leather-1']);
  });

  it('shows every image without a selected variant or on data without variant links', () => {
    expect(ids(imagesForVariant(images, undefined))).toEqual(ids(images));
    // List data has no variantId field at all.
    const listData: { id: string; variantId?: string | null }[] = [{ id: 'a' }, { id: 'b' }];
    expect(ids(imagesForVariant(listData, 'steel'))).toEqual(['a', 'b']);
  });
});

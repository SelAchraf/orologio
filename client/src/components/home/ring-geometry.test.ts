import { describe, expect, it } from 'vitest';
import { ringRadius, smallestGap } from './ring-geometry';

describe('collections ring radius', () => {
  // Phone and desktop card widths (13.5rem and 19rem), with their gaps.
  const cases = [
    { width: 216, gap: 16 },
    { width: 304, gap: 20 },
  ];

  it('keeps at least the gap between neighbouring front cards for 3 to 12 categories', () => {
    for (const { width, gap } of cases) {
      for (let count = 3; count <= 12; count++) {
        const radius = ringRadius(count, width, gap);
        expect(smallestGap(count, radius, width)).toBeGreaterThanOrEqual(gap - 0.01);
      }
    }
  });

  it('grows with the number of cards and is not much larger than needed', () => {
    const r6 = ringRadius(6, 304, 20);
    const r10 = ringRadius(10, 304, 20);
    expect(r10).toBeGreaterThan(r6);
    expect(smallestGap(10, r10 * 0.95, 304)).toBeLessThan(20);
  });
});

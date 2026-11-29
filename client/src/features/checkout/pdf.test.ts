import { describe, expect, it } from 'vitest';
import { A4, buildPdf } from './pdf';

const fakeJpeg = (size: number) => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  bytes.set([0xff, 0xd9], size - 2);
  return bytes;
};

const latin1 = (bytes: Uint8Array) => Array.from(bytes, (b) => String.fromCharCode(b)).join('');

describe('buildPdf', () => {
  const pages = [
    { jpeg: fakeJpeg(64), width: 1654, height: 2339 },
    { jpeg: fakeJpeg(80), width: 1654, height: 2339 },
  ];
  const pdf = buildPdf(pages, { title: 'Bon de commande ORO-1' });
  const text = latin1(pdf);

  it('writes a PDF with one A4 page per image', () => {
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text.match(/\/Type \/Page /g)).toHaveLength(2);
    expect(text).toContain(`/MediaBox [0 0 ${A4.width} ${A4.height}]`);
    expect(text.match(/\/Filter \/DCTDecode \/Length (\d+)/g)).toEqual([
      '/Filter /DCTDecode /Length 64',
      '/Filter /DCTDecode /Length 80',
    ]);
  });

  it('has a cross-reference table pointing at every object', () => {
    const startxref = Number(/startxref\n(\d+)\n/.exec(text)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const entries = [...text.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) =>
      Number(m[1]),
    );
    expect(entries).toHaveLength(9); // catalog, pages, info + 3 per page
    entries.forEach((offset, i) => {
      expect(text.slice(offset, offset + 12)).toMatch(new RegExp(`^${i + 1} 0 obj\\n`));
    });
    expect(text).toContain('/Size 10');
  });

  it('stores the title as UTF-16 so any language survives', () => {
    expect(text).toContain('/Title <FEFF0042006F006E');
  });

  it('refuses an empty document', () => {
    expect(() => buildPdf([], { title: 'x' })).toThrow();
  });
});

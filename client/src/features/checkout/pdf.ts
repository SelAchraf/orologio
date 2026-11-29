/**
 * A minimal PDF 1.4 writer: one full-page JPEG per page, nothing else (D-049). The pages are
 * drawn by the browser on a canvas, so the PDF needs no fonts and no text layout of its own.
 */

export interface PdfPage {
  /** JPEG file bytes (baseline, RGB), as `canvas.toBlob('image/jpeg')` produces them. */
  jpeg: Uint8Array;
  /** Image size in pixels. */
  width: number;
  height: number;
}

/** A4 portrait in PDF points. */
export const A4 = { width: 595.28, height: 841.89 } as const;

const num = (n: number) => String(Math.round(n * 100) / 100);

/** PDF text string as UTF-16BE hex with a BOM, so any title survives. */
function pdfText(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex.toUpperCase()}>`;
}

export function buildPdf(
  pages: PdfPage[],
  { title, size = A4 }: { title: string; size?: { width: number; height: number } },
): Uint8Array {
  if (pages.length === 0) throw new Error('A PDF needs at least one page');
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: string) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${body}\nendobj\n`);
  };

  // 1 catalog, 2 page tree, 3 info, then three objects per page: page, contents, image.
  const pageId = (i: number) => 4 + i * 3;
  const count = 3 + pages.length * 3;

  push('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // binary marker comment
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(
    2,
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] /Count ${pages.length} >>`,
  );
  object(3, `<< /Title ${pdfText(title)} /Producer (OROLOGIO) >>`);

  pages.forEach((page, i) => {
    const id = pageId(i);
    const w = num(size.width);
    const h = num(size.height);
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    );
    const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    object(id + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

    offsets[id + 2] = length;
    push(
      `${id + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
    );
    push(page.jpeg);
    push('\nendstream\nendobj\n');
  });

  const xref = length;
  let table = `xref\n0 ${count + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= count; id++)
    table += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size ${count + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

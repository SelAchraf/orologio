import { interpolate } from '@/lib/i18n';
import { A4, buildPdf, type PdfPage } from './pdf';
import type { DocumentRow, OrderDocument } from './order-document';

/**
 * Draws the bon de commande on A4 canvases and wraps them in a PDF (D-049). Loaded on demand
 * from the confirmation page. The browser's own text engine shapes Arabic, applies the bidi
 * algorithm and uses the site's web fonts, which plain PDF text drawing cannot do.
 */

const PX_PER_PT = 200 / 72; // 200 dpi
const W = A4.width;
const H = A4.height;
const MARGIN = 44;
const CONTENT = W - MARGIN * 2;
const FOOTER_TOP = H - MARGIN - 26;

// docs/DESIGN.md palette.
const FOREST = '#0d2d1e';
const CHAMPAGNE = '#d4a382';
const IVORY = '#f5f1ea';
const CHARCOAL = '#22251f';
const MUTED = '#6b6a63';
const LINE = '#e4ded4';

const LATIN = '"Inter", system-ui, sans-serif';
const FACES = {
  ltr: { body: LATIN, display: '"Cormorant Garamond", Georgia, serif', displayWeight: 500 },
  rtl: {
    body: '"IBM Plex Sans Arabic", "Noto Sans Arabic", system-ui, sans-serif',
    display: '"IBM Plex Sans Arabic", "Noto Sans Arabic", system-ui, sans-serif',
    displayWeight: 500,
  },
};

type Align = 'start' | 'end';

/**
 * Isolates (LRI … PDI) keep a Latin run such as "+213…" or "0555 12 34 56" whole inside Arabic.
 * Rather than rely on every browser's canvas honouring them, Arabic lines are cut into runs here
 * and placed right to left, each in its own direction (Chrome draws both ways identically).
 */
const ISOLATE = /\u2066([^\u2069]*)\u2069?/g;
const stripControls = (text: string) => text.replace(/[\u2066\u2069]/g, '');

function runs(text: string): { text: string; ltr: boolean }[] {
  const out: { text: string; ltr: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(ISOLATE)) {
    if (match.index > last)
      out.push({ text: stripControls(text.slice(last, match.index)), ltr: false });
    out.push({ text: match[1] ?? '', ltr: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push({ text: stripControls(text.slice(last)), ltr: false });
  return out;
}

/** Spaces inside an isolate never break a line, so a phone number stays in one piece. */
const keepIsolatesWhole = (text: string) =>
  text.replace(/\u2066[^\u2069]*\u2069/g, (run) => run.replace(/ /g, '\u00a0'));

interface TextStyle {
  size: number;
  weight?: number;
  color?: string;
  display?: boolean;
  /** Latin-only run (reference, SKU, phone): left to right, in the Latin face. */
  ltr?: boolean;
}

/** Table columns, as offsets from the content's start edge (mirrored in Arabic). */
const COL = {
  product: { x: 0, w: 188 },
  sku: { x: 198, w: 96 },
  unitEnd: 382,
  qtyEnd: 420,
  totalEnd: CONTENT,
};

class Painter {
  readonly pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = MARGIN;
  private readonly rtl: boolean;
  private readonly faces: (typeof FACES)['ltr'];

  constructor(private readonly doc: OrderDocument) {
    this.rtl = doc.dir === 'rtl';
    this.faces = FACES[doc.dir];
  }

  newPage() {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * PX_PER_PT);
    canvas.height = Math.round(H * PX_PER_PT);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(PX_PER_PT, 0, 0, PX_PER_PT, 0, 0);
    ctx.textBaseline = 'alphabetic';
    this.ctx = ctx;
    this.pages.push(canvas);
    this.y = MARGIN;
  }

  /** Physical x of a logical offset from the content's start edge. */
  x(offset: number) {
    return this.rtl ? W - MARGIN - offset : MARGIN + offset;
  }

  font(style: TextStyle) {
    const family = style.ltr ? LATIN : style.display ? this.faces.display : this.faces.body;
    const weight = style.weight ?? (style.display ? this.faces.displayWeight : 400);
    return `${weight} ${style.size}px ${family}`;
  }

  measure(text: string, style: TextStyle) {
    this.ctx.font = this.font(style);
    return this.ctx.measureText(stripControls(text)).width;
  }

  text(text: string, offset: number, y: number, style: TextStyle, align: Align = 'start') {
    const { ctx } = this;
    ctx.font = this.font(style);
    ctx.fillStyle = style.color ?? CHARCOAL;
    if (!this.rtl || style.ltr) {
      ctx.direction = 'ltr';
      ctx.textAlign = (align === 'start') !== this.rtl ? 'left' : 'right';
      ctx.fillText(stripControls(text), this.x(offset), y);
      return;
    }
    const parts = runs(text).map((part) => ({ ...part, width: ctx.measureText(part.text).width }));
    const total = parts.reduce((sum, part) => sum + part.width, 0);
    let right = align === 'start' ? this.x(offset) : this.x(offset) + total;
    ctx.textAlign = 'right';
    for (const part of parts) {
      ctx.direction = part.ltr ? 'ltr' : 'rtl';
      ctx.fillText(part.text, right, y);
      right -= part.width;
    }
  }

  /** Splits text into lines that fit `width`, on spaces, or anywhere for one over-long word. */
  wrap(text: string, width: number, style: TextStyle): string[] {
    const lines: string[] = [];
    for (const paragraph of keepIsolatesWhole(text).split(/\r?\n/)) {
      let line = '';
      // Ordinary spaces only: no-break spaces (price groups, isolated runs) hold together.
      for (const word of paragraph.split(/[ \t]+/).filter(Boolean)) {
        const candidate = line ? `${line} ${word}` : word;
        if (this.measure(candidate, style) <= width) {
          line = candidate;
          continue;
        }
        if (line) lines.push(line);
        line = word;
        while (this.measure(line, style) > width && line.length > 1) {
          let cut = line.length - 1;
          while (cut > 1 && this.measure(line.slice(0, cut), style) > width) cut--;
          lines.push(line.slice(0, cut));
          line = line.slice(cut);
        }
      }
      if (line) lines.push(line);
    }
    return lines.length ? lines : [''];
  }

  paragraph(text: string, offset: number, y: number, width: number, style: TextStyle, lh: number) {
    const lines = this.wrap(text, width, style);
    lines.forEach((line, i) => this.text(line, offset, y + i * lh, style));
    return lines.length * lh;
  }

  rule(from: number, to: number, y: number, color = LINE, weight = 0.6) {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(this.x(from), y);
    ctx.lineTo(this.x(to), y);
    ctx.stroke();
  }

  box(from: number, width: number, top: number, height: number, color: string) {
    this.ctx.fillStyle = color;
    const left = this.rtl ? W - MARGIN - from - width : MARGIN + from;
    this.ctx.fillRect(left, top, width, height);
  }

  /** Starts a new page when `height` more points would run into the footer. */
  ensure(height: number, onNewPage?: () => void) {
    if (this.y + height <= FOOTER_TOP) return;
    this.newPage();
    this.continuationHeader();
    onNewPage?.();
  }

  continuationHeader() {
    const { doc } = this;
    this.text(doc.title, 0, this.y + 10, { size: 11, weight: 600, color: FOREST });
    this.text(doc.orderNumber.value, CONTENT, this.y + 10, { size: 10, ltr: true }, 'end');
    this.rule(0, CONTENT, this.y + 20, CHAMPAGNE, 0.8);
    this.y += 40;
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Waits for every face and subset the document uses, so nothing is drawn in a fallback font. */
async function loadFonts(doc: OrderDocument, painter: Painter) {
  const sample = JSON.stringify(doc);
  const styles: TextStyle[] = [
    { size: 10 },
    { size: 10, weight: 500 },
    { size: 10, weight: 600 },
    { size: 10, display: true },
    { size: 10, ltr: true },
    { size: 10, ltr: true, weight: 600 },
  ];
  try {
    await Promise.all(styles.map((s) => document.fonts.load(painter.font(s), sample)));
    await document.fonts.ready;
  } catch {
    // A font that cannot load falls back to the system face; the document is still drawn.
  }
}

function drawHeader(p: Painter, doc: OrderDocument, logo: HTMLImageElement | null) {
  const top = p.y;
  let startBottom: number;
  if (logo) {
    const h = 26;
    const w = (logo.naturalWidth / logo.naturalHeight) * h;
    const left = doc.dir === 'rtl' ? W - MARGIN - w : MARGIN;
    p.ctx.drawImage(logo, left, top, w, h);
    startBottom = top + h;
  } else {
    p.text(doc.store.name, 0, top + 20, { size: 22, display: true, color: FOREST });
    startBottom = top + 26;
  }

  // Store details at the end edge.
  const width = 210;
  let y = top + 8;
  p.text(doc.store.name, CONTENT, y, { size: 9.5, weight: 600, color: FOREST }, 'end');
  for (const line of doc.store.address ? p.wrap(doc.store.address, width, { size: 8.5 }) : []) {
    y += 12;
    p.text(line, CONTENT, y, { size: 8.5, color: MUTED }, 'end');
  }
  if (doc.store.phone) {
    y += 12;
    p.text(doc.store.phone, CONTENT, y, { size: 8.5, color: MUTED, ltr: true }, 'end');
  }

  p.y = Math.max(startBottom, y + 4) + 14;
  p.rule(0, CONTENT, p.y, CHAMPAGNE, 0.8);
  p.y += 40;
}

function drawTitle(p: Painter, doc: OrderDocument) {
  p.text(doc.title, 0, p.y, { size: 30, display: true, color: FOREST });
  p.y += 26;
  const items = [
    { ...doc.orderNumber, ltr: true },
    { ...doc.date, ltr: false },
  ];
  items.forEach((item, i) => {
    const x = i * 190;
    p.text(item.label, x, p.y, { size: 8, color: MUTED });
    p.text(item.value, x, p.y + 15, { size: 11, weight: 600, ltr: item.ltr });
  });
  p.y += 34;
  p.rule(0, CONTENT, p.y);
  p.y += 24;
}

function drawRows(
  p: Painter,
  title: string,
  rows: DocumentRow[],
  from: number,
  width: number,
  top: number,
) {
  const labelWidth = 64;
  let y = top;
  p.text(title, from, y, { size: 9.5, weight: 600, color: FOREST });
  y += 18;
  for (const row of rows) {
    p.text(row.label, from, y, { size: 8.5, color: MUTED });
    y += p.paragraph(
      row.value,
      from + labelWidth,
      y,
      width - labelWidth,
      { size: 9.5, ltr: row.ltr },
      13,
    );
    y += 3;
  }
  return y;
}

function drawParties(p: Painter, doc: OrderDocument) {
  const end1 = drawRows(p, doc.customer.title, doc.customer.rows, 0, 290, p.y);
  const end2 = drawRows(p, doc.order.title, doc.order.rows, 320, CONTENT - 320, p.y);
  p.y = Math.max(end1, end2) + 18;
}

function drawTableHeader(p: Painter, doc: OrderDocument) {
  const h = doc.table.headers;
  const style: TextStyle = { size: 8, weight: 600, color: FOREST };
  p.box(0, CONTENT, p.y, 22, IVORY);
  const base = p.y + 14;
  p.text(h.product, COL.product.x + 8, base, style);
  p.text(h.sku, COL.sku.x, base, style);
  p.text(h.unitPrice, COL.unitEnd, base, style, 'end');
  p.text(h.quantity, COL.qtyEnd, base, style, 'end');
  p.text(h.total, COL.totalEnd - 8, base, style, 'end');
  p.y += 22;
}

function drawLines(p: Painter, doc: OrderDocument) {
  p.ensure(80);
  drawTableHeader(p, doc);
  const nameStyle: TextStyle = { size: 9.5, weight: 500 };
  const variantStyle: TextStyle = { size: 8.5, color: MUTED };
  const skuStyle: TextStyle = { size: 8.5, ltr: true };
  const numStyle: TextStyle = { size: 9.5 };

  for (const line of doc.table.lines) {
    const width = COL.product.w - 8;
    const names = p.wrap(line.product, width, nameStyle);
    const variants = line.variant ? p.wrap(line.variant, width, variantStyle) : [];
    const skus = p.wrap(line.sku, COL.sku.w, skuStyle);
    const height = Math.max(names.length * 13 + variants.length * 12, skus.length * 12) + 16;
    p.ensure(height, () => drawTableHeader(p, doc));

    const base = p.y + 17;
    names.forEach((t, i) => p.text(t, COL.product.x + 8, base + i * 13, nameStyle));
    variants.forEach((t, i) =>
      p.text(t, COL.product.x + 8, base + names.length * 13 + i * 12, variantStyle),
    );
    skus.forEach((t, i) => p.text(t, COL.sku.x, base + i * 12, skuStyle));
    p.text(line.unitPrice, COL.unitEnd, base, numStyle, 'end');
    p.text(line.quantity, COL.qtyEnd, base, numStyle, 'end');
    p.text(line.total, COL.totalEnd - 8, base, { ...numStyle, weight: 500 }, 'end');
    p.y += height;
    p.rule(0, CONTENT, p.y);
  }
  p.y += 18;
}

function drawTotals(p: Painter, doc: OrderDocument) {
  const width = 230;
  const from = CONTENT - width;
  p.ensure(doc.totals.length * 20 + 12);
  for (const row of doc.totals) {
    if (row.strong) {
      p.rule(from, CONTENT, p.y - 4, FOREST, 0.6);
      p.y += 16;
      p.text(row.label, from, p.y, { size: 11, weight: 600, color: FOREST });
      p.text(row.value, CONTENT - 8, p.y, { size: 13, weight: 600, color: FOREST }, 'end');
      p.y += 12;
    } else {
      p.y += 4;
      p.text(row.label, from, p.y, { size: 9.5, color: MUTED });
      p.text(row.value, CONTENT - 8, p.y, { size: 9.5 }, 'end');
      p.y += 14;
    }
  }
  p.y += 28;
}

function drawNextStep(p: Painter, doc: OrderDocument) {
  const style: TextStyle = { size: 9.5 };
  const lines = p.wrap(doc.nextStep.text, CONTENT - 36, style);
  const height = 34 + lines.length * 14 + 6;
  p.ensure(height);
  p.box(0, CONTENT, p.y, height, IVORY);
  p.box(0, 2, p.y, height, CHAMPAGNE);
  p.text(doc.nextStep.title, 18, p.y + 22, { size: 9.5, weight: 600, color: FOREST });
  lines.forEach((t, i) => p.text(t, 18, p.y + 40 + i * 14, style));
  p.y += height;
}

function drawFooters(p: Painter, doc: OrderDocument) {
  const total = p.pages.length;
  p.pages.forEach((canvas, i) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    p.ctx = ctx;
    const top = H - MARGIN - 6;
    p.rule(0, CONTENT, top - 10);
    const pageLabel = interpolate(doc.pageLabel, { page: i + 1, pages: total });
    const labelWidth = p.measure(pageLabel, { size: 8 }) + 16;
    if (doc.contact) {
      p.paragraph(doc.contact, 0, top + 4, CONTENT - labelWidth, { size: 8, color: MUTED }, 11);
    }
    p.text(pageLabel, CONTENT, top + 4, { size: 8, color: MUTED }, 'end');
  });
}

function toJpeg(canvas: HTMLCanvasElement): Promise<PdfPage> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('Canvas export failed'));
        blob
          .arrayBuffer()
          .then((buffer) =>
            resolve({ jpeg: new Uint8Array(buffer), width: canvas.width, height: canvas.height }),
          )
          .catch(reject);
      },
      'image/jpeg',
      0.92,
    );
  });
}

export async function createOrderPdf(doc: OrderDocument): Promise<Blob> {
  const painter = new Painter(doc);
  painter.newPage();
  const [logo] = await Promise.all([
    loadImage('/brand/orologio-logo-forest.png'),
    loadFonts(doc, painter),
  ]);

  drawHeader(painter, doc, logo);
  drawTitle(painter, doc);
  drawParties(painter, doc);
  drawLines(painter, doc);
  drawTotals(painter, doc);
  drawNextStep(painter, doc);
  drawFooters(painter, doc);

  const pages: PdfPage[] = [];
  for (const canvas of painter.pages) pages.push(await toJpeg(canvas));
  const bytes = buildPdf(pages, { title: doc.pdfTitle });
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

/** Hands the file to the browser as a download. */
export function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers read the file after click() returns; release it a little later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

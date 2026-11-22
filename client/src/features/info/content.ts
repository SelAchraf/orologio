/**
 * Formatting subset for information pages and FAQ answers (D-037): `##` and `###` headings,
 * paragraphs (blank line), bullet (`-`, `*`) and numbered (`1.`) lists, **bold**, *italic*
 * (or _italic_) and [links](url). Everything else is plain text: there is no HTML, and the
 * renderer only ever builds React elements, so markup typed by an editor is shown as text.
 * Older plain-text content keeps rendering as before: paragraphs from blank lines, single line
 * breaks kept.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong' | 'em'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] };

export type Block =
  | { type: 'h2' | 'h3'; id: string; text: string; children: Inline[] }
  | { type: 'p'; lines: Inline[][] }
  | { type: 'ul' | 'ol'; items: Inline[][] };

const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBERED = /^\s*\d{1,3}[.)]\s+(.*)$/;
const HEADING = /^(#{2,3})\s+(.+?)\s*#*\s*$/;

/** Links allowed in content: web, e-mail, phone, and paths on this site. */
export function safeHref(href: string): string | null {
  const h = href.trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(h)) return h;
  if (h.startsWith('/') && !h.startsWith('//')) return h;
  return null;
}

const INLINE: { type: 'link' | 'strong' | 'em'; re: RegExp }[] = [
  { type: 'link', re: /\[([^\]\n]+)\]\(([^)\s]+)\)/ },
  // Bold may hold italic (*…*); a closing ** is never followed by a third star.
  { type: 'strong', re: /\*\*(?=\S)([^\n]*?\S)\*\*(?!\*)/ },
  { type: 'em', re: /(?<![\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/ },
  { type: 'em', re: /(?<!\w)_(?=\S)([^_\n]*?\S)_(?!\w)/ },
];

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let rest = text;
  while (rest) {
    let best: { type: 'link' | 'strong' | 'em'; m: RegExpExecArray } | null = null;
    for (const { type, re } of INLINE) {
      const m = re.exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { type, m };
    }
    if (!best) {
      out.push({ type: 'text', text: rest });
      break;
    }
    const { type, m } = best;
    if (m.index > 0) out.push({ type: 'text', text: rest.slice(0, m.index) });
    if (type === 'link') {
      const href = safeHref(m[2]!);
      const children = parseInline(m[1]!);
      // A link to a refused address keeps its label as plain text.
      out.push(...(href ? [{ type: 'link' as const, href, children }] : children));
    } else {
      out.push({ type, children: parseInline(m[1]!) });
    }
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

export function inlineText(nodes: Inline[]): string {
  return nodes.map((n) => (n.type === 'text' ? n.text : inlineText(n.children))).join('');
}

function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function parseContent(source: string): Block[] {
  const blocks: Block[] = [];
  const used = new Set<string>();
  let para: string[] = [];
  let list: { type: 'ul' | 'ol'; items: string[] } | null = null;
  let headings = 0;

  const flush = () => {
    if (para.length) blocks.push({ type: 'p', lines: para.map(parseInline) });
    if (list) blocks.push({ type: list.type, items: list.items.map(parseInline) });
    para = [];
    list = null;
  };

  for (const raw of source.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      headings += 1;
      const children = parseInline(heading[2]!);
      const text = inlineText(children);
      // Latin titles give readable anchors; Arabic ones fall back to a numbered id.
      let id = slugify(text) || `section-${headings}`;
      while (used.has(id)) id = `${id}-${headings}`;
      used.add(id);
      blocks.push({ type: heading[1] === '##' ? 'h2' : 'h3', id, text, children });
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    const item = bullet ?? numbered;
    if (item) {
      const type = bullet ? 'ul' : 'ol';
      if (para.length || (list && list.type !== type)) flush();
      list ??= { type, items: [] };
      list.items.push(item[1]!);
      continue;
    }
    if (list) {
      // An indented line continues the previous list item; anything else starts a paragraph.
      if (/^\s{2,}/.test(raw)) {
        list.items[list.items.length - 1] += ` ${line.trim()}`;
        continue;
      }
      flush();
    }
    para.push(line.trim());
  }
  flush();
  return blocks;
}

/** Text without formatting, e.g. for the meta description and the FAQ structured data. */
export function toPlainText(source: string): string {
  return parseContent(source)
    .map((b) => {
      switch (b.type) {
        case 'p':
          return b.lines.map(inlineText).join(' ');
        case 'ul':
        case 'ol':
          return b.items.map(inlineText).join(' ');
        default:
          return b.text;
      }
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Text the owner still has to complete (seeded drafts, D-037). */
export const PLACEHOLDER = /\[\s*(?:À|A) compléter|\[\s*يُ?ستكمل/i;
export const hasPlaceholder = (...texts: (string | null | undefined)[]) =>
  texts.some((t) => Boolean(t && PLACEHOLDER.test(t)));

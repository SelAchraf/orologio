#!/usr/bin/env node
/**
 * Builds the OROLOGIO technical reference PDF.
 *
 *   1. Renders every docs/technical/diagrams/*.mmd to an .svg next to it (Mermaid, in headless Chrome).
 *   2. Converts docs/technical/TECHNICAL_REFERENCE.md to HTML: numbered headings, a linked table of
 *      contents, highlight.js code blocks, callouts, and the diagram SVGs inlined.
 *   3. Prints it with Chrome to docs/technical/OROLOGIO_Technical_Reference.pdf (A4, page numbers,
 *      commit and date in the footer, PDF outline), after checking that no table or code block is
 *      wider than the page.
 *
 * Run from this folder:  npm install --no-package-lock && node build-pdf.mjs
 * Chrome is found at CHROME_PATH, or the usual Linux/macOS install paths.
 * The footer's commit and date come from the Markdown front matter (`commit:`, `date:`), i.e. the
 * commit the text describes, not the one the PDF happens to be built from.
 */
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { Marked } from 'marked';
import hljs from 'highlight.js';
import puppeteer from 'puppeteer-core';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const DIAGRAMS = join(ROOT, 'diagrams');
const SOURCE = join(ROOT, 'TECHNICAL_REFERENCE.md');
const OUTPUT = join(ROOT, 'OROLOGIO_Technical_Reference.pdf');
// The intermediate HTML is kept for inspection outside the repository (Prettier would check it).
const HTML_OUT = join(tmpdir(), 'orologio-technical-reference.html');
const MERMAID_JS = require.resolve('mermaid/dist/mermaid.min.js');
const HLJS_CSS = readFileSync(require.resolve('highlight.js/styles/github.css'), 'utf8');

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('Chrome not found; set CHROME_PATH');
  return found;
}

// ---------------------------------------------------------------------------
// 1. Diagrams
// ---------------------------------------------------------------------------

async function renderDiagrams(browser) {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html><body></body></html>');
  await page.addScriptTag({ path: MERMAID_JS });
  await page.evaluate(() => {
    // eslint-disable-next-line no-undef
    mermaid.initialize({
      startOnLoad: false,
      theme: 'neutral',
      securityLevel: 'strict',
      fontFamily: 'DejaVu Sans, Arial, sans-serif',
      themeVariables: { fontSize: '15px' },
      flowchart: { useMaxWidth: true, curve: 'basis' },
      er: { useMaxWidth: true, fontSize: 14 },
      sequence: { useMaxWidth: true, messageFontSize: 15, actorFontSize: 15, noteFontSize: 14 },
      state: { useMaxWidth: true },
    });
  });
  const files = readdirSync(DIAGRAMS).filter((f) => f.endsWith('.mmd'));
  for (const svg of readdirSync(DIAGRAMS).filter((f) => f.endsWith('.svg'))) {
    if (!files.includes(svg.replace(/\.svg$/, '.mmd'))) unlinkSync(join(DIAGRAMS, svg));
  }
  for (const file of files) {
    const name = file.replace(/\.mmd$/, '');
    const source = readFileSync(join(DIAGRAMS, file), 'utf8');
    const svg = await page.evaluate(
      async (id, src) => {
        // eslint-disable-next-line no-undef
        const { svg } = await mermaid.render(id, src);
        return svg;
      },
      `diagram-${name}`,
      source,
    );
    writeFileSync(join(DIAGRAMS, `${name}.svg`), svg);
    console.log(`  diagram  ${name}.svg`);
  }
  await page.close();
}

// ---------------------------------------------------------------------------
// 2. Markdown → HTML
// ---------------------------------------------------------------------------

function parseFrontMatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) return { meta: {}, body: text };
  const meta = Object.fromEntries(
    match[1]
      .split('\n')
      .map((line) => /^(\w+):\s*(.*)$/.exec(line))
      .filter(Boolean)
      .map(([, k, v]) => [k, v.replace(/^["']|["']$/g, '')]),
  );
  return { meta, body: text.slice(match[0].length) };
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/<[^>]+>/g, '')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function toHtml(markdown) {
  const counters = [0, 0, 0];
  const toc = [];
  const usedIds = new Set();
  const marked = new Marked({ gfm: true });

  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        if (depth > 3) return `<h${depth}>${inner}</h${depth}>\n`;
        counters[depth - 1] += 1;
        for (let i = depth; i < counters.length; i++) counters[i] = 0;
        const number = counters.slice(0, depth).join('.');
        let id = `s${number.replace(/\./g, '-')}-${slugify(inner)}`.slice(0, 80);
        while (usedIds.has(id)) id += '-x';
        usedIds.add(id);
        if (depth <= 2) toc.push({ depth, number, id, html: inner });
        return `<h${depth} id="${id}"><span class="num">${number}</span> ${inner}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const language = lang && hljs.getLanguage(lang) ? lang : null;
        const highlighted = language ? hljs.highlight(text, { language }).value : escapeHtml(text);
        return `<pre class="code"><code class="hljs${language ? ` language-${language}` : ''}">${highlighted}</code></pre>\n`;
      },
      codespan({ text }) {
        // `text` arrives raw: escape it, then offer line breaks after path and identifier
        // separators so narrow table columns wrap at "/" or "_" instead of inside a word.
        return `<code>${escapeHtml(text).replace(/([/_.,:(])(?=[^\s])/g, '$1<wbr>')}</code>`;
      },
      blockquote({ tokens }) {
        const inner = this.parser.parse(tokens);
        const plain = inner.replace(/<[^>]+>/g, '').trim();
        let kind = 'note';
        if (plain.startsWith('⚠')) kind = 'warn';
        else if (/^(✗|Not implemented)/.test(plain)) kind = 'missing';
        return `<blockquote class="callout ${kind}">${inner}</blockquote>\n`;
      },
      image({ href, text }) {
        const match = /^diagrams\/([\w-]+)\.svg$/.exec(href);
        if (match) {
          const svg = readFileSync(join(DIAGRAMS, `${match[1]}.svg`), 'utf8');
          return `<figure class="diagram">${svg}<figcaption>${escapeHtml(text)}</figcaption></figure>`;
        }
        return `<img src="${href}" alt="${escapeHtml(text)}">`;
      },
    },
  });

  const body = marked.parse(markdown);
  const tocHtml = [
    '<nav class="toc"><h1 class="toc-title">Contents</h1><ol>',
    ...toc.map(
      (t) =>
        `<li class="toc-${t.depth}"><a href="#${t.id}"><span class="num">${t.number}</span> ${t.html}</a></li>`,
    ),
    '</ol></nav>',
  ].join('\n');
  return { body, tocHtml };
}

const CSS = `
@page { size: A4; }
:root { --ink:#1c2420; --muted:#5b665f; --forest:#1f3d2f; --rule:#d9dfdb; --champagne:#b89b5e; }
* { box-sizing: border-box; }
html { font-size: 9.6pt; }
body { font-family: 'DejaVu Sans', 'Noto Sans', 'Noto Sans Arabic', Arial, sans-serif; color: var(--ink);
  line-height: 1.45; margin: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h1, h2, h3, h4 { color: var(--forest); line-height: 1.2; break-after: avoid; page-break-after: avoid; }
h1 { font-size: 19pt; margin: 0 0 10pt; padding-bottom: 5pt; border-bottom: 2px solid var(--champagne);
  break-before: page; page-break-before: always; }
h2 { font-size: 13.5pt; margin: 16pt 0 6pt; }
h3 { font-size: 11pt; margin: 12pt 0 4pt; }
h4 { font-size: 10pt; margin: 10pt 0 4pt; }
.num { color: var(--champagne); margin-inline-end: 4pt; }
p, li { orphans: 3; widows: 3; }
a { color: #1d5b8f; text-decoration: none; }
code { font-family: 'DejaVu Sans Mono', 'Liberation Mono', monospace; font-size: 0.88em;
  background: #f2f4f3; padding: 0 2px; border-radius: 2px; overflow-wrap: break-word; }
pre.code { background: #f6f8fa; border: 1px solid var(--rule); border-radius: 4px; padding: 7pt 9pt;
  white-space: pre-wrap; overflow-wrap: anywhere; font-size: 8pt; line-height: 1.35; break-inside: avoid; }
pre.code code { background: none; padding: 0; font-size: inherit; }
table { width: 100%; border-collapse: collapse; margin: 6pt 0 10pt; font-size: 7.9pt; table-layout: auto; }
thead { display: table-header-group; }
tr { break-inside: avoid; page-break-inside: avoid; }
th, td { border: 1px solid var(--rule); padding: 3pt 4pt; vertical-align: top; text-align: start;
  overflow-wrap: break-word; word-break: normal; hyphens: manual; }
th { background: #eef2ef; color: var(--forest); }
td code, th code { font-size: 0.95em; }
blockquote.callout { margin: 8pt 0; padding: 6pt 9pt; border-inline-start: 4px solid; border-radius: 3px; break-inside: avoid; }
blockquote.callout p { margin: 2pt 0; }
blockquote.note { background: #eef4f8; border-color: #5b8db8; }
blockquote.warn { background: #fdf5e6; border-color: #d08a1e; }
blockquote.missing { background: #f8eeee; border-color: #b85b5b; }
figure.diagram { margin: 10pt 0; text-align: center; break-inside: avoid; }
figure.diagram svg { max-width: 100%; height: auto; max-height: 225mm; }
figcaption { font-size: 8pt; color: var(--muted); margin-top: 4pt; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; }
.cover .brand { letter-spacing: 6pt; color: var(--champagne); font-size: 12pt; }
.cover .title { font-size: 30pt; color: var(--forest); margin: 8pt 0; border: none; break-before: auto; }
.cover .sub { font-size: 12pt; color: var(--muted); }
.cover dl { margin-top: 28pt; display: grid; grid-template-columns: max-content 1fr; gap: 4pt 14pt; font-size: 10pt; }
.cover dt { color: var(--muted); } .cover dd { margin: 0; }
nav.toc { break-before: page; }
nav.toc .toc-title { break-before: auto; }
nav.toc ol { list-style: none; padding: 0; margin: 0; columns: 1; }
nav.toc li { margin: 1.5pt 0; }
nav.toc li.toc-1 { font-weight: bold; margin-top: 6pt; }
nav.toc li.toc-2 { padding-inline-start: 16pt; font-size: 9pt; }
${HLJS_CSS}
`;

function page({ meta, tocHtml, body }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(meta.title ?? 'Technical Reference')}</title>
<style>${CSS}</style></head>
<body>
<section class="cover">
  <div class="brand">OROLOGIO</div>
  <h1 class="title">${escapeHtml((meta.title ?? 'Technical Reference').replace(/^OROLOGIO\s+/, ''))}</h1>
  <div class="sub">${escapeHtml(meta.subtitle ?? '')}</div>
  <dl>
    <dt>Documented commit</dt><dd><code>${escapeHtml(meta.commit ?? '')}</code></dd>
    <dt>Date</dt><dd>${escapeHtml(meta.date ?? '')}</dd>
    <dt>Source</dt><dd><code>docs/technical/TECHNICAL_REFERENCE.md</code></dd>
  </dl>
</section>
${tocHtml}
<main>${body}</main>
</body></html>`;
}

// ---------------------------------------------------------------------------
// 3. Print
// ---------------------------------------------------------------------------

/** Tables, code blocks and figures wider than the printable width (A4 minus margins). */
async function findOverflow(browserPage) {
  return browserPage.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('table, pre, figure, img')) {
      const parentWidth = el.parentElement.clientWidth;
      if (el.scrollWidth > parentWidth + 1 || el.getBoundingClientRect().width > parentWidth + 1) {
        const heading = (() => {
          let n = el;
          while (n && n.previousElementSibling === null) n = n.parentElement;
          while (n && !/^H[1-4]$/.test(n.tagName)) n = n.previousElementSibling ?? n.parentElement;
          return n ? n.textContent.trim().slice(0, 60) : '?';
        })();
        out.push(
          `${el.tagName.toLowerCase()} under "${heading}": ${el.scrollWidth}px > ${parentWidth}px`,
        );
      }
    }
    return out;
  });
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--no-sandbox', '--font-render-hinting=none'],
  });
  try {
    console.log('Rendering diagrams…');
    await renderDiagrams(browser);

    console.log('Converting Markdown…');
    const { meta, body: markdown } = parseFrontMatter(readFileSync(SOURCE, 'utf8'));
    const { body, tocHtml } = toHtml(markdown);
    const html = page({ meta, tocHtml, body });
    writeFileSync(HTML_OUT, html);

    console.log('Printing PDF…');
    const browserPage = await browser.newPage();
    // Printable width of A4 with 16 mm side margins: 178 mm ≈ 673 CSS px.
    await browserPage.setViewport({ width: 673, height: 1000 });
    await browserPage.emulateMediaType('print');
    await browserPage.setContent(html, { waitUntil: 'load' });
    await browserPage.evaluate(() => document.fonts.ready);

    const overflow = await findOverflow(browserPage);
    if (overflow.length) {
      console.warn(`WARNING: ${overflow.length} element(s) wider than the page:`);
      for (const line of overflow) console.warn(`  - ${line}`);
    } else {
      console.log('  no table, code block or diagram is wider than the page');
    }

    const footer = `
      <div style="width:100%; font-size:7pt; color:#5b665f; padding:0 16mm; display:flex; justify-content:space-between; font-family:'DejaVu Sans',Arial,sans-serif;">
        <span>OROLOGIO Technical Reference · commit ${escapeHtml(meta.commit ?? '')} · ${escapeHtml(meta.date ?? '')}</span>
        <span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span>
      </div>`;
    await browserPage.pdf({
      path: OUTPUT,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: footer,
      margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' },
      outline: true,
      tagged: true,
    });
    console.log(`Wrote ${OUTPUT}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { describe, expect, it } from 'vitest';
import { hasPlaceholder, parseContent, parseInline, safeHref, toPlainText } from './content';

describe('parseContent', () => {
  it('reads headings with stable ids, Arabic titles falling back to numbered ids', () => {
    const blocks = parseContent(
      '## Délais de livraison\n\n### Détails\n\n## التوصيل\n\n## Délais de livraison',
    );
    expect(blocks.map((b) => [b.type, 'id' in b ? b.id : ''])).toEqual([
      ['h2', 'delais-de-livraison'],
      ['h3', 'details'],
      ['h2', 'section-3'],
      ['h2', 'delais-de-livraison-4'],
    ]);
  });

  it('reads bullet and numbered lists, with indented continuation lines', () => {
    const blocks = parseContent('- un\n* deux\n  suite\n\n1. premier\n2) second');
    expect(blocks).toEqual([
      {
        type: 'ul',
        items: [[{ type: 'text', text: 'un' }], [{ type: 'text', text: 'deux suite' }]],
      },
      {
        type: 'ol',
        items: [[{ type: 'text', text: 'premier' }], [{ type: 'text', text: 'second' }]],
      },
    ]);
  });

  it('keeps legacy plain text: paragraphs from blank lines, single line breaks kept', () => {
    const blocks = parseContent('Ligne une\nLigne deux\n\n\nAutre paragraphe');
    expect(blocks).toEqual([
      {
        type: 'p',
        lines: [[{ type: 'text', text: 'Ligne une' }], [{ type: 'text', text: 'Ligne deux' }]],
      },
      { type: 'p', lines: [[{ type: 'text', text: 'Autre paragraphe' }]] },
    ]);
  });

  it('treats a single # and raw HTML as plain text', () => {
    const blocks = parseContent('# Pas un titre\n<script>alert(1)</script>');
    expect(blocks).toHaveLength(1);
    expect(toPlainText('# Pas un titre\n<b>gras</b>')).toBe('# Pas un titre <b>gras</b>');
  });
});

describe('parseInline', () => {
  it('reads bold, italic and nested formatting', () => {
    expect(parseInline('a **gras** et *italique* et _aussi_ **avec *imbriqué***')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'strong', children: [{ type: 'text', text: 'gras' }] },
      { type: 'text', text: ' et ' },
      { type: 'em', children: [{ type: 'text', text: 'italique' }] },
      { type: 'text', text: ' et ' },
      { type: 'em', children: [{ type: 'text', text: 'aussi' }] },
      { type: 'text', text: ' ' },
      {
        type: 'strong',
        children: [
          { type: 'text', text: 'avec ' },
          { type: 'em', children: [{ type: 'text', text: 'imbriqué' }] },
        ],
      },
    ]);
  });

  it('keeps links to safe addresses and turns others into plain text', () => {
    expect(parseInline('[Livraison](/fr/pages/SHIPPING)')).toEqual([
      { type: 'link', href: '/fr/pages/SHIPPING', children: [{ type: 'text', text: 'Livraison' }] },
    ]);
    expect(parseInline('[x](javascript:alert(1))')[0]).toEqual({ type: 'text', text: 'x' });
    expect(safeHref('https://wa.me/213')).toBe('https://wa.me/213');
    expect(safeHref('mailto:a@b.dz')).toBe('mailto:a@b.dz');
    expect(safeHref('//evil.example')).toBeNull();
    expect(safeHref('data:text/html,hi')).toBeNull();
  });

  it('leaves lone stars, underscores in words and arithmetic alone', () => {
    expect(parseInline('2 * 3 * 4 et snake_case_name')).toEqual([
      { type: 'text', text: '2 * 3 * 4 et snake_case_name' },
    ]);
  });
});

describe('toPlainText and placeholders', () => {
  it('drops formatting for the meta description', () => {
    expect(toPlainText('## Titre\n\nUn **texte** avec [lien](/fr).\n\n- a\n- b')).toBe(
      'Titre Un texte avec lien. a b',
    );
  });

  it('finds draft markers in both languages', () => {
    expect(hasPlaceholder('Délai : [À compléter : jours]')).toBe(true);
    expect(hasPlaceholder('المدة: [يُستكمل: الأيام]')).toBe(true);
    expect(hasPlaceholder('Texte final', null, undefined)).toBe(false);
  });
});

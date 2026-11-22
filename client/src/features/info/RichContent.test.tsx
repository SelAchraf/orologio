// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { RichContent } from './RichContent';

afterEach(cleanup);

const renderContent = (source: string) =>
  render(
    <MemoryRouter>
      <RichContent source={source} />
    </MemoryRouter>,
  );

describe('RichContent', () => {
  it('renders headings, lists, emphasis and links', () => {
    const { container } = renderContent(
      '## Livraison\n\nVoir **les frais** sur la page [Livraison](/fr/pages/SHIPPING) ou [WhatsApp](https://wa.me/213).\n\n1. Commander\n2. Payer',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Livraison' }).id).toBe('livraison');
    expect(container.querySelector('strong')?.textContent).toBe('les frais');
    expect(screen.getByRole('link', { name: 'Livraison' }).getAttribute('href')).toBe(
      '/fr/pages/SHIPPING',
    );
    const external = screen.getByRole('link', { name: 'WhatsApp' });
    expect(external.getAttribute('target')).toBe('_blank');
    expect(external.getAttribute('rel')).toBe('noopener noreferrer');
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
  });

  it('never renders HTML typed in the content', () => {
    const { container } = renderContent(
      '<img src=x onerror="alert(1)"> <script>alert(1)</script> [x](javascript:alert(1))',
    );
    expect(container.querySelector('img, script')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
  });

  it('shows legacy plain text as paragraphs with line breaks', () => {
    const { container } = renderContent('Ligne une\nLigne deux\n\nDeuxième paragraphe');
    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]!.querySelectorAll('br')).toHaveLength(1);
  });

  it('highlights draft markers', () => {
    const { container } = renderContent('Délai : [À compléter : jours].');
    expect(container.querySelector('mark')?.textContent).toBe('[À compléter : jours]');
  });
});

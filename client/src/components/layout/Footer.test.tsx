// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '@/lib/i18n/provider';
import type { PageKey } from '@/types/catalog';
import { Footer } from './Footer';

afterEach(cleanup);

const renderFooter = (publishedPages: PageKey[]) =>
  render(
    <MemoryRouter>
      <I18nProvider locale="fr">
        <Footer settings={null} publishedPages={publishedPages} />
      </I18nProvider>
    </MemoryRouter>,
  );

describe('Footer information links', () => {
  it('links only the published pages', () => {
    renderFooter(['SHIPPING', 'FAQ']);
    expect(screen.getByRole('link', { name: 'Livraison' }).getAttribute('href')).toBe(
      '/fr/pages/SHIPPING',
    );
    expect(screen.getByRole('link', { name: 'FAQ' })).toBeTruthy();
    for (const name of [
      'À propos',
      'Retours et échanges',
      'Confidentialité',
      'Conditions générales',
    ]) {
      expect(screen.queryByRole('link', { name })).toBeNull();
    }
  });

  it('hides the column when no page is published', () => {
    renderFooter([]);
    expect(screen.queryByRole('heading', { name: 'Informations' })).toBeNull();
  });
});

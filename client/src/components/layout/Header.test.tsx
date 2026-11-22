// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { I18nProvider } from '@/lib/i18n/provider';
import type { Locale } from '@/lib/i18n/locale';
import { CartContext } from '@/features/cart/context';
import type { PageKey } from '@/types/catalog';
import { Header } from './Header';

afterEach(cleanup);

function renderHeader(url: string, locale: Locale = 'fr', publishedPages: PageKey[] = ['ABOUT']) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <I18nProvider locale={locale}>
            <CartContext.Provider value={{ items: [], count: 0, dispatch: () => {} }}>
              <Header publishedPages={publishedPages} />
            </CartContext.Provider>
          </I18nProvider>
        ),
      },
    ],
    { initialEntries: [url] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

/** The desktop bar (the mobile drawer is closed, so this is the only menu nav). */
const bar = () => screen.getByRole('navigation');
const trigger = (name = 'Genre') => screen.getByRole('button', { name });

describe('Header menu', () => {
  it('opens and closes the Genre panel on click', async () => {
    renderHeader('/fr');
    expect(trigger()).toHaveProperty('ariaExpanded', 'false');
    expect(screen.queryByRole('link', { name: 'Homme' })).toBeNull();
    fireEvent.click(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(trigger().getAttribute('aria-controls')!)).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Homme' })).toBeTruthy();
    fireEvent.click(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Homme' })).toBeNull());
  });

  it('closes on Escape and returns focus to the trigger', () => {
    renderHeader('/fr');
    fireEvent.click(trigger());
    const femme = screen.getByRole('link', { name: 'Femme' });
    act(() => femme.focus());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger());
  });

  it('hides À propos in the bar and the drawer until the page is published', () => {
    renderHeader('/fr', 'fr', []);
    expect(screen.queryByRole('link', { name: 'À propos' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    expect(screen.queryByRole('link', { name: 'À propos' })).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Boutique' }).length).toBeGreaterThan(1);
  });

  it('closes on an outside click', () => {
    renderHeader('/fr');
    fireEvent.click(trigger());
    fireEvent.pointerDown(document.body);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it.each([
    ['fr', 'Genre', ['Homme', 'Femme', 'Mixte', 'Enfant'], ['Accueil', 'Boutique', 'À propos']],
    ['ar', 'الجنس', ['رجال', 'نساء', 'للجنسين', 'أطفال'], ['الرئيسية', 'المتجر', 'من نحن']],
  ] as const)('links to the right pages in %s', (locale, genre, genders, top) => {
    renderHeader(`/${locale}`, locale);
    const hrefs = top.map((name) => within(bar()).getByRole('link', { name }).getAttribute('href'));
    expect(hrefs).toEqual([`/${locale}`, `/${locale}/shop`, `/${locale}/pages/ABOUT`]);
    fireEvent.click(trigger(genre));
    expect(genders.map((name) => screen.getByRole('link', { name }).getAttribute('href'))).toEqual(
      ['men', 'women', 'unisex', 'kids'].map((g) => `/${locale}/shop?gender=${g}`),
    );
  });

  it.each(['/fr/shop', '/fr/shop?gender=women', '/fr/shop/montres-sport', '/fr/product/chrono-1'])(
    'highlights Boutique on %s, never Genre',
    (url) => {
      renderHeader(url);
      const boutique = screen.getByRole('link', { name: 'Boutique' });
      expect(['page', 'true']).toContain(boutique.getAttribute('aria-current'));
      expect(boutique.className.split(' ')).toContain('text-forest');
      expect(screen.getByRole('link', { name: 'Accueil' }).getAttribute('aria-current')).toBeNull();
      expect(trigger().getAttribute('aria-current')).toBeNull();
      expect(trigger().className.split(' ')).not.toContain('text-forest');
    },
  );

  it('marks Femme as the current page on /fr/shop?gender=women', () => {
    renderHeader('/fr/shop?gender=women');
    fireEvent.click(trigger());
    expect(screen.getByRole('link', { name: 'Femme' }).getAttribute('aria-current')).toBe('page');
    for (const name of ['Homme', 'Mixte', 'Enfant']) {
      expect(screen.getByRole('link', { name }).getAttribute('aria-current')).toBeNull();
    }
  });

  it('follows a gender change made elsewhere (filter panel) and closes on navigation', async () => {
    const router = renderHeader('/fr/shop?gender=women');
    fireEvent.click(trigger());
    await act(() => router.navigate('/fr/shop?gender=men'));
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger());
    expect(screen.getByRole('link', { name: 'Homme' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Femme' }).getAttribute('aria-current')).toBeNull();
  });
});

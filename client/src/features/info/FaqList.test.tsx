// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { I18nProvider } from '@/lib/i18n/provider';
import type { Locale } from '@/lib/i18n/locale';
import type { FaqItem } from '@/types/catalog';
import { FaqList } from './FaqList';
import { filterFaq, normalizeSearch } from './faqSearch';

const ITEMS: FaqItem[] = [
  {
    id: 'a',
    questionFr: 'Comment se fait le paiement ?',
    questionAr: 'كيف يتم الدفع؟',
    answerFr: 'En **espèces** à la livraison.',
    answerAr: 'نقدًا عند الاستلام.',
  },
  {
    id: 'b',
    questionFr: 'Livrez-vous partout en Algérie ?',
    questionAr: 'هل توصلون إلى كل الولايات؟',
    answerFr: 'Dans les wilayas proposées à la commande.',
    answerAr: 'إلى الولايات المتاحة عند الطلب.',
  },
];

const scrollIntoView = vi.fn();
beforeAll(() => {
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  scrollIntoView.mockClear();
});

function renderFaq(url = '/fr/pages/faq', locale: Locale = 'fr') {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <I18nProvider locale={locale}>
            <FaqList
              items={ITEMS}
              settings={{
                storeNameFr: 'OROLOGIO',
                storeNameAr: 'OROLOGIO',
                whatsappNumber: '+213 555 00 00 00',
                contactPhone: null,
                contactEmail: 'contact@orologio.example',
                addressFr: null,
                addressAr: null,
                addressMapsUrl: null,
                instagramUrl: null,
                facebookUrl: null,
                tiktokUrl: null,
              }}
            />
          </I18nProvider>
        ),
      },
    ],
    { initialEntries: [url] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const question = (name: string) => screen.getByRole('button', { name });

describe('FAQ accordion', () => {
  it('starts closed and toggles answers with aria-expanded and aria-controls', async () => {
    renderFaq();
    const first = question('Comment se fait le paiement ?');
    expect(first.getAttribute('aria-expanded')).toBe('false');
    const panel = document.getElementById(first.getAttribute('aria-controls')!)!;
    expect(panel).not.toBeNull();
    expect(panel.textContent).toBe('');

    await userEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(panel.textContent).toContain('espèces');
    // Several answers can be open at once.
    await userEvent.click(question('Livrez-vous partout en Algérie ?'));
    expect(first.getAttribute('aria-expanded')).toBe('true');

    await userEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(panel.textContent).toBe(''));
  });

  it('works with the keyboard', async () => {
    const user = userEvent.setup();
    renderFaq();
    await user.tab(); // search box
    await user.tab();
    const first = question('Comment se fait le paiement ?');
    expect(document.activeElement).toBe(first);
    await user.keyboard('{Enter}');
    expect(first.getAttribute('aria-expanded')).toBe('true');
    await user.keyboard(' ');
    expect(first.getAttribute('aria-expanded')).toBe('false');
    await user.tab();
    expect(document.activeElement).toBe(question('Livrez-vous partout en Algérie ?'));
  });

  it('opens and scrolls to the question named in the hash', async () => {
    const router = renderFaq('/fr/pages/faq#q-b');
    expect(question('Livrez-vous partout en Algérie ?').getAttribute('aria-expanded')).toBe('true');
    expect(question('Comment se fait le paiement ?').getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(document.getElementById('q-b')).not.toBeNull();

    await act(() => router.navigate('/fr/pages/faq#q-a'));
    expect(question('Comment se fait le paiement ?').getAttribute('aria-expanded')).toBe('true');
  });

  it('filters live, shows an empty state, and offers the store contact links', async () => {
    const user = userEvent.setup();
    renderFaq();
    const search = screen.getByRole('searchbox', { name: 'Rechercher une question' });
    await user.type(search, 'especes'); // matches "espèces" in an answer, accents ignored
    expect(screen.queryByRole('button', { name: 'Livrez-vous partout en Algérie ?' })).toBeNull();
    expect(question('Comment se fait le paiement ?')).toBeTruthy();

    await user.clear(search);
    await user.type(search, 'montre en or');
    expect(screen.getByText('Aucune question ne correspond à « montre en or ».')).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: 'Effacer la recherche' })[0]!);
    // Both questions are back (question headings hold the expand button; the contact title does not).
    const questions = screen
      .getAllByRole('heading', { level: 2 })
      .filter((h) => h.querySelector('button[aria-expanded]'));
    expect(questions).toHaveLength(2);

    expect(screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toBe(
      'https://wa.me/213555000000',
    );
    expect(screen.queryByRole('link', { name: /Téléphone/ })).toBeNull();
  });

  it('adds FAQPage structured data in the current language', () => {
    renderFaq('/ar/pages/faq', 'ar');
    const json = JSON.parse(
      document.querySelector('script[type="application/ld+json"]')!.textContent!,
    );
    expect(json['@type']).toBe('FAQPage');
    expect(json.mainEntity[0]).toEqual({
      '@type': 'Question',
      name: 'كيف يتم الدفع؟',
      acceptedAnswer: { '@type': 'Answer', text: 'نقدًا عند الاستلام.' },
    });
  });
});

describe('FAQ search helpers', () => {
  it('ignores case, accents and Arabic letter variants', () => {
    expect(normalizeSearch('  Éxpédition  RAPIDE ')).toBe('expedition rapide');
    expect(normalizeSearch('أَطفال')).toBe(normalizeSearch('اطفال'));
    expect(normalizeSearch('الولاية')).toBe(normalizeSearch('الولايه'));
  });

  it('needs every word and searches answers as plain text', () => {
    const items = ITEMS.map((i) => ({ id: i.id, question: i.questionFr, answer: i.answerFr }));
    expect(filterFaq(items, '').map((i) => i.id)).toEqual(['a', 'b']);
    expect(filterFaq(items, 'wilayas commande').map((i) => i.id)).toEqual(['b']);
    expect(filterFaq(items, 'wilayas paiement')).toEqual([]);
    expect(filterFaq(items, '**')).toEqual([]);
  });
});

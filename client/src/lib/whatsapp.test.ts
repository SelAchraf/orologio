import { describe, expect, it } from 'vitest';
import { cartMessage, productMessage, whatsappUrl } from './whatsapp';
import { normalizeAlgerianPhone } from './phone';

describe('whatsapp helpers', () => {
  it('builds a wa.me link with the number digits and encoded message', () => {
    expect(whatsappUrl('+213 555 00 00 00', 'Bonjour & merci')).toBe(
      'https://wa.me/213555000000?text=Bonjour%20%26%20merci',
    );
  });

  it('composes a product message, omitting the variant line for single-variant products', () => {
    const labels = {
      greeting: 'Bonjour',
      product: 'Produit',
      variant: 'Version',
      quantity: 'Quantité',
      price: 'Prix',
      link: 'Lien',
    };
    expect(
      productMessage({
        labels,
        productName: 'Montre',
        variantName: null,
        quantity: 2,
        price: '45 000 DA',
        url: 'https://example.test/fr/product/montre',
      }),
    ).toBe(
      'Bonjour\n\nProduit: Montre\nQuantité: 2\nPrix: 45 000 DA\nLien: https://example.test/fr/product/montre',
    );
  });

  it('composes a cart message with one block per line and the subtotal', () => {
    expect(
      cartMessage({
        labels: {
          greeting: 'Bonjour',
          subtotal: 'Sous-total',
          deliveryNote: 'Livraison à confirmer.',
        },
        lines: [
          {
            productName: 'Montre A',
            variantName: 'Noir',
            sku: 'A-NOIR',
            quantity: 2,
            lineTotal: '90 000 DA',
            url: 'https://example.test/fr/product/a',
          },
          {
            productName: 'Montre B',
            variantName: null,
            sku: 'B-1',
            quantity: 1,
            lineTotal: '30 000 DA',
            url: 'https://example.test/fr/product/b',
          },
        ],
        subtotal: '120 000 DA',
      }),
    ).toBe(
      [
        'Bonjour',
        '',
        '2 × Montre A — Noir (A-NOIR) — 90 000 DA',
        'https://example.test/fr/product/a',
        '1 × Montre B (B-1) — 30 000 DA',
        'https://example.test/fr/product/b',
        '',
        'Sous-total: 120 000 DA',
        'Livraison à confirmer.',
      ].join('\n'),
    );
  });
});

describe('normalizeAlgerianPhone (client)', () => {
  it('matches the server rules', () => {
    expect(normalizeAlgerianPhone('+213 551 23 45 67')).toBe('0551234567');
    expect(normalizeAlgerianPhone('0551 23 45 6')).toBeNull();
  });
});

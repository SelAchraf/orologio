import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fr } from '@/lib/i18n/fr';
import { ar } from '@/lib/i18n/ar';
import { formatPrice } from '@/lib/format';
import type { StoreSettings } from '@/types/catalog';
import { buildOrderDocument, orderDocumentFileName } from './order-document';
import { shouldAutoDownloadDocument, storeLastOrder, type StoredOrder } from './last-order';

const stored: StoredOrder = {
  wilayaNameFr: 'Alger',
  wilayaNameAr: 'الجزائر',
  communeNameFr: 'Hydra',
  communeNameAr: 'حيدرة',
  order: {
    orderNumber: 'ORO-7K2M9QXA',
    status: 'PENDING',
    paymentMethod: 'COD',
    customerName: 'Amina Benali',
    customerPhone: '0555123456',
    wilayaCode: 16,
    wilayaName: 'Alger',
    commune: 'Hydra',
    communeCode: 1628,
    address: null,
    customerNote: null,
    deliveryType: 'STOP_DESK',
    subtotal: '57000',
    deliveryFee: '450',
    total: '57450',
    createdAt: '2026-11-29T10:05:00.000Z',
    items: [
      {
        productNameFr: 'Montre Classique',
        productNameAr: 'ساعة كلاسيكية',
        variantNameFr: 'Acier',
        variantNameAr: 'فولاذ',
        sku: 'CLS-001',
        unitPrice: '25000',
        quantity: 2,
        lineTotal: '50000',
      },
      {
        productNameFr: 'Bracelet cuir',
        productNameAr: 'سوار جلد',
        variantNameFr: 'Noir',
        variantNameAr: 'أسود',
        sku: 'BRC-9',
        unitPrice: '7000',
        quantity: 1,
        lineTotal: '7000',
      },
    ],
  },
};

const settings: StoreSettings = {
  storeNameFr: 'OROLOGIO',
  storeNameAr: 'أورولوجيو',
  whatsappNumber: '+213555000111',
  contactPhone: '0770000222',
  contactEmail: null,
  addressFr: 'Hydra, Alger',
  addressAr: 'حيدرة، الجزائر',
  addressMapsUrl: null,
  instagramUrl: null,
  facebookUrl: null,
  tiktokUrl: null,
};

describe('buildOrderDocument', () => {
  it('uses the saved order totals, formatted like the confirmation page', () => {
    const doc = buildOrderDocument(stored, settings, 'fr', fr);
    expect(doc.totals.map((r) => r.value)).toEqual([
      formatPrice('57000', 'fr'),
      formatPrice('450', 'fr'),
      formatPrice('57450', 'fr'),
    ]);
    expect(doc.totals.at(-1)?.strong).toBe(true);
    expect(doc.table.lines.map((l) => [l.unitPrice, l.quantity, l.total])).toEqual([
      [formatPrice('25000', 'fr'), '2', formatPrice('50000', 'fr')],
      [formatPrice('7000', 'fr'), '1', formatPrice('7000', 'fr')],
    ]);
    expect(doc.nextStep.text).toContain(formatPrice('57450', 'fr'));
  });

  it('localizes names, wilaya, delivery type and labels in French', () => {
    const doc = buildOrderDocument(stored, settings, 'fr', fr);
    expect(doc.dir).toBe('ltr');
    expect(doc.title).toBe('Bon de commande');
    expect(doc.store).toEqual({ name: 'OROLOGIO', address: 'Hydra, Alger', phone: '0770000222' });
    expect(doc.table.lines[0]).toMatchObject({
      product: 'Montre Classique',
      variant: 'Acier',
      sku: 'CLS-001',
    });
    const rows = Object.fromEntries(doc.customer.rows.map((r) => [r.label, r.value]));
    expect(rows).toMatchObject({
      Wilaya: 'Alger',
      Commune: 'Hydra',
      [fr.orderDocument.address]: fr.checkout.stopDeskPickup,
      Livraison: fr.checkout.stopDesk,
    });
    expect(doc.order.rows.map((r) => r.value)).toEqual([
      fr.orderDocument.paymentCod,
      fr.order.statusPending,
    ]);
  });

  it('shows the address of a home delivery, and the stored commune name when there is no other (D-051)', () => {
    const home: StoredOrder = {
      wilayaNameFr: 'Alger',
      wilayaNameAr: 'الجزائر',
      order: { ...stored.order, deliveryType: 'HOME', address: 'Rue des Pins' },
    };
    const rows = buildOrderDocument(home, settings, 'ar', ar).customer.rows;
    expect(rows.find((r) => r.label === ar.orderDocument.address)?.value).toBe('Rue des Pins');
    // A home delivery without an address has no address row.
    const bare = { ...home, order: { ...home.order, address: null } };
    expect(
      buildOrderDocument(bare, settings, 'fr', fr).customer.rows.map((r) => r.label),
    ).not.toContain(fr.orderDocument.address);
    // Saved before D-051: no localized commune names, so the order's own snapshot is shown.
    expect(rows.find((r) => r.label === ar.orderDocument.commune)?.value).toBe('Hydra');
  });

  it('localizes for Arabic, right to left, with Latin runs isolated', () => {
    const doc = buildOrderDocument(stored, settings, 'ar', ar);
    expect(doc.dir).toBe('rtl');
    expect(doc.title).toBe('وصل الطلب');
    expect(doc.store.name).toBe('أورولوجيو');
    expect(doc.table.lines[1]).toMatchObject({ product: 'سوار جلد', variant: 'أسود' });
    expect(doc.customer.rows.find((r) => r.value === 'الجزائر')).toBeTruthy();
    expect(doc.customer.rows.find((r) => r.value === 'حيدرة')).toBeTruthy();
    expect(doc.customer.rows.find((r) => r.value === ar.checkout.stopDeskPickup)).toBeTruthy();
    expect(doc.customer.rows.find((r) => r.value === '0555123456')?.ltr).toBe(true);
    expect(doc.nextStep.text).toContain('⁦0555123456⁩');
    expect(doc.contact).toContain('⁦+213555000111⁩');
    expect(doc.totals.at(-1)?.value).toBe(formatPrice('57450', 'ar'));
  });

  it('names WhatsApp as a contact channel only and never contains a barcode', () => {
    const withBarcode = structuredClone(stored);
    // Even if a code slipped into the saved order, only the SKU is read (D-043).
    Object.assign(withBarcode.order.items[0]!, { barcode: '4006381333931' });
    const doc = buildOrderDocument(withBarcode, settings, 'fr', fr);
    const text = JSON.stringify(doc);
    expect(text).not.toContain('4006381333931');
    expect(text.toLowerCase()).not.toMatch(/barcode|code-barres/);
    expect(doc.contact).toContain('WhatsApp');
    expect(doc.contact).not.toMatch(/command(ez|er) (sur|via|par) WhatsApp/i);
  });

  it('falls back to the phone, then to no contact line, without settings', () => {
    const phoneOnly = buildOrderDocument(stored, { ...settings, whatsappNumber: null }, 'fr', fr);
    expect(phoneOnly.contact).toContain('0770000222');
    expect(phoneOnly.contact).not.toContain('WhatsApp');

    const none = buildOrderDocument(stored, null, 'fr', fr);
    expect(none.contact).toBeNull();
    expect(none.store).toEqual({ name: 'OROLOGIO', address: null, phone: null });
  });
});

describe('orderDocumentFileName', () => {
  it('is the same Latin name in both languages', () => {
    expect(orderDocumentFileName('ORO-7K2M9QXA')).toBe('bon-de-commande-ORO-7K2M9QXA.pdf');
    expect(buildOrderDocument(stored, settings, 'ar', ar).fileName).toBe(
      'bon-de-commande-ORO-7K2M9QXA.pdf',
    );
  });

  it('drops characters that are unsafe in a file name', () => {
    expect(orderDocumentFileName('../ORO 1/2')).toBe('bon-de-commande-ORO12.pdf');
    expect(orderDocumentFileName('')).toBe('bon-de-commande-commande.pdf');
  });
});

describe('shouldAutoDownloadDocument', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('says yes once per order, then no on reload', () => {
    storeLastOrder(stored);
    expect(shouldAutoDownloadDocument('ORO-7K2M9QXA')).toBe(true);
    expect(shouldAutoDownloadDocument('ORO-7K2M9QXA')).toBe(false);
    expect(shouldAutoDownloadDocument('ORO-7K2M9QXA')).toBe(false);
  });

  it('says yes again for the next order', () => {
    expect(shouldAutoDownloadDocument('ORO-AAAA1111')).toBe(true);
    expect(shouldAutoDownloadDocument('ORO-BBBB2222')).toBe(true);
    expect(shouldAutoDownloadDocument('ORO-BBBB2222')).toBe(false);
  });

  it('never downloads by itself when storage is unavailable', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(shouldAutoDownloadDocument('ORO-7K2M9QXA')).toBe(false);
  });
});

import { interpolate, pick, type Locale } from '@/lib/i18n';
import type { Dictionary } from '@/lib/i18n/types';
import { formatPrice } from '@/lib/format';
import { formatDateTime } from '@/lib/dates';
import type { StoreSettings } from '@/types/catalog';
import type { StoredOrder } from './last-order';

/**
 * The "bon de commande" of a website order (D-049), as plain strings ready to be drawn.
 * Built only from the order saved on this device at checkout and the public store settings;
 * barcodes are never part of an order snapshot, so they cannot appear here (D-043).
 */
export interface OrderDocument {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  fileName: string;
  /** PDF metadata title; Latin only so every reader shows it. */
  pdfTitle: string;
  store: { name: string; address: string | null; phone: string | null };
  title: string;
  orderNumber: { label: string; value: string };
  date: { label: string; value: string };
  customer: { title: string; rows: DocumentRow[] };
  order: { title: string; rows: DocumentRow[] };
  table: {
    headers: { product: string; sku: string; unitPrice: string; quantity: string; total: string };
    lines: DocumentLine[];
  };
  totals: { label: string; value: string; strong?: boolean }[];
  nextStep: { title: string; text: string };
  /** WhatsApp (or phone) as a way to ask a question, never to order (D-034). */
  contact: string | null;
  /** "Page {page} / {pages}" template, filled in once the pages are laid out. */
  pageLabel: string;
}

export interface DocumentRow {
  label: string;
  value: string;
  /** Latin-only values (phone numbers) are drawn left to right in both languages. */
  ltr?: boolean;
}

export interface DocumentLine {
  product: string;
  variant: string;
  sku: string;
  unitPrice: string;
  quantity: string;
  total: string;
}

/** Keeps a Latin run (phone, reference) in one piece inside Arabic text: LRI … PDI. */
const isolate = (text: string, locale: Locale) => (locale === 'ar' ? `⁦${text}⁩` : text);

/** `bon-de-commande-ORO-XXXX.pdf` in both languages; anything unsafe in a file name is dropped. */
export function orderDocumentFileName(orderNumber: string): string {
  const safe = orderNumber.replace(/[^A-Za-z0-9_-]/g, '');
  return `bon-de-commande-${safe || 'commande'}.pdf`;
}

export function buildOrderDocument(
  stored: StoredOrder,
  settings: StoreSettings | null,
  locale: Locale,
  dict: Dictionary,
): OrderDocument {
  const d = dict.orderDocument;
  const { order } = stored;
  const price = (amount: string) => formatPrice(amount, locale);
  const contactNumber = settings?.whatsappNumber ?? settings?.contactPhone ?? null;
  const contactTemplate = settings?.whatsappNumber ? d.contactWhatsapp : d.contactPhone;

  return {
    locale,
    dir: locale === 'ar' ? 'rtl' : 'ltr',
    fileName: orderDocumentFileName(order.orderNumber),
    pdfTitle: `Bon de commande ${order.orderNumber}`,
    store: {
      name: (settings && pick(settings, 'storeName', locale)) || dict.meta.siteName,
      address: (settings && pick(settings, 'address', locale)) || null,
      phone: settings?.contactPhone ?? settings?.whatsappNumber ?? null,
    },
    title: d.title,
    orderNumber: { label: d.orderNumber, value: order.orderNumber },
    date: { label: d.date, value: formatDateTime(order.createdAt, locale) },
    customer: {
      title: d.customer,
      rows: [
        { label: d.name, value: order.customerName },
        { label: d.phone, value: order.customerPhone, ltr: true },
        { label: d.wilaya, value: pick(stored, 'wilayaName', locale) || order.wilayaName },
        { label: d.commune, value: pick(stored, 'communeName', locale) || order.commune },
        // The address is optional for home delivery (no row without one); a stop-desk parcel is
        // collected at the carrier's point (D-051).
        ...(order.address || order.deliveryType === 'STOP_DESK'
          ? [{ label: d.address, value: order.address ?? dict.checkout.stopDeskPickup }]
          : []),
        {
          label: d.delivery,
          value: dict.checkout[order.deliveryType === 'HOME' ? 'home' : 'stopDesk'],
        },
      ],
    },
    order: {
      title: d.order,
      rows: [
        { label: d.payment, value: d.paymentCod },
        { label: dict.order.status, value: dict.order.statusPending },
      ],
    },
    table: {
      headers: {
        product: d.product,
        sku: d.sku,
        unitPrice: d.unitPrice,
        quantity: d.quantity,
        total: d.lineTotal,
      },
      lines: order.items.map((item) => ({
        product: pick(item, 'productName', locale),
        variant: pick(item, 'variantName', locale),
        sku: item.sku,
        unitPrice: price(item.unitPrice),
        quantity: String(item.quantity),
        total: price(item.lineTotal),
      })),
    },
    totals: [
      { label: dict.checkout.subtotal, value: price(order.subtotal) },
      { label: dict.checkout.deliveryFee, value: price(order.deliveryFee) },
      { label: dict.checkout.total, value: price(order.total), strong: true },
    ],
    nextStep: {
      title: d.nextStepTitle,
      text: interpolate(d.nextStep, {
        phone: isolate(order.customerPhone, locale),
        total: price(order.total),
      }),
    },
    contact: contactNumber
      ? interpolate(contactTemplate, { phone: isolate(contactNumber, locale) })
      : null,
    pageLabel: d.page,
  };
}

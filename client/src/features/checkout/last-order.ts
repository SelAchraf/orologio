import type { Order } from '@/types/order';

const KEY = 'orologio:last-order';

export interface StoredOrder {
  order: Order;
  wilayaNameAr: string;
  wilayaNameFr: string;
  /** The commune as listed at checkout, in both languages (D-051); absent on orders saved before. */
  communeNameAr?: string;
  communeNameFr?: string;
}

/** The confirmation page reads the just-created order from this device only (no public lookup endpoint). */
export function storeLastOrder(value: StoredOrder) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function loadLastOrder(orderNumber: string): StoredOrder | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredOrder;
    return parsed?.order?.orderNumber === orderNumber ? parsed : null;
  } catch {
    return null;
  }
}

const DOCUMENT_KEY = 'orologio:last-order-document';

/**
 * The bon de commande downloads by itself once per order (D-049): the order number is kept
 * next to the saved order, so a reload or coming back to the page does not download it again.
 */
export function shouldAutoDownloadDocument(orderNumber: string): boolean {
  try {
    if (sessionStorage.getItem(DOCUMENT_KEY) === orderNumber) return false;
    sessionStorage.setItem(DOCUMENT_KEY, orderNumber);
    return true;
  } catch {
    // Without storage there is no way to remember it: leave it to the button.
    return false;
  }
}

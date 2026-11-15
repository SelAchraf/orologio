import type { Order } from '@/types/order';

const KEY = 'orologio:last-order';

export interface StoredOrder {
  order: Order;
  wilayaNameAr: string;
  wilayaNameFr: string;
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

import { api } from './api';
import type { PageMeta } from '@/types/catalog';
import type { DeliveryType } from '@/types/order';
import type {
  AdminDeliveryRate,
  AdminOrder,
  AdminOrderRow,
  AdminPage,
  AdminProductRow,
  AdminSettings,
  AdminUser,
  AdminWilaya,
  DashboardSummary,
  OrderListQuery,
  OrderStatus,
  PageKey,
} from '@/types/admin';

const A = '/v1/admin';
/** Cookie-authenticated requests; credentials matter only when the API is on another origin. */
const opts = { withCredentials: true } as const;

// Auth
export async function adminLogin(email: string, password: string): Promise<AdminUser> {
  const { data } = await api.post<{ user: AdminUser }>(
    `${A}/auth/login`,
    { email, password },
    opts,
  );
  return data.user;
}
export async function adminLogout(): Promise<void> {
  await api.post(`${A}/auth/logout`, undefined, opts);
}
export async function adminMe(signal?: AbortSignal): Promise<AdminUser> {
  const { data } = await api.get<{ user: AdminUser }>(`${A}/auth/me`, { ...opts, signal });
  return data.user;
}

// Dashboard
export async function fetchDashboard(signal?: AbortSignal): Promise<DashboardSummary> {
  const { data } = await api.get<DashboardSummary>(`${A}/dashboard`, { ...opts, signal });
  return data;
}

// Orders
export async function fetchAdminOrders(
  query: OrderListQuery,
  signal?: AbortSignal,
): Promise<{ orders: AdminOrderRow[]; meta: PageMeta }> {
  const params = Object.fromEntries(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== ''),
  );
  const { data } = await api.get<{ orders: AdminOrderRow[]; meta: PageMeta }>(`${A}/orders`, {
    ...opts,
    params,
    signal,
  });
  return data;
}
export async function fetchAdminOrder(id: string, signal?: AbortSignal): Promise<AdminOrder> {
  const { data } = await api.get<{ order: AdminOrder }>(`${A}/orders/${encodeURIComponent(id)}`, {
    ...opts,
    signal,
  });
  return data.order;
}
export async function createManualOrder(input: {
  items: { variantId: string; quantity: number }[];
  customer: { fullName: string; phone: string; commune: string; address: string; note?: string };
  delivery: { wilayaCode: number; deliveryType: DeliveryType };
  internalNote?: string;
}): Promise<AdminOrder> {
  const { data } = await api.post<{ order: AdminOrder }>(`${A}/orders`, input, opts);
  return data.order;
}
export async function updateOrderNote(id: string, internalNote: string | null) {
  const { data } = await api.patch<{ order: AdminOrder }>(
    `${A}/orders/${encodeURIComponent(id)}`,
    { internalNote },
    opts,
  );
  return data.order;
}
export async function changeOrderStatus(id: string, status: OrderStatus, note?: string) {
  const { data } = await api.patch<{ order: AdminOrder }>(
    `${A}/orders/${encodeURIComponent(id)}/status`,
    { status, ...(note ? { note } : {}) },
    opts,
  );
  return data.order;
}

// Catalog lookup for manual orders
export async function searchAdminProducts(search: string, signal?: AbortSignal) {
  const { data } = await api.get<{ products: AdminProductRow[] }>(`${A}/products`, {
    ...opts,
    params: { search, isPublished: 'true', pageSize: 10 },
    signal,
  });
  return data.products;
}

// Delivery rates
export async function fetchAdminDeliveryRates(signal?: AbortSignal): Promise<AdminWilaya[]> {
  const { data } = await api.get<{ wilayas: AdminWilaya[] }>(`${A}/delivery-rates`, {
    ...opts,
    signal,
  });
  return data.wilayas;
}
export async function upsertDeliveryRate(
  wilayaCode: number,
  input: { homeFee: string; stopDeskFee: string | null; isActive: boolean },
): Promise<AdminDeliveryRate> {
  const { data } = await api.put<{ rate: AdminDeliveryRate }>(
    `${A}/delivery-rates/${wilayaCode}`,
    input,
    opts,
  );
  return data.rate;
}
export async function deleteDeliveryRate(wilayaCode: number): Promise<void> {
  await api.delete(`${A}/delivery-rates/${wilayaCode}`, opts);
}

// Settings and pages
export async function fetchAdminSettings(signal?: AbortSignal): Promise<AdminSettings> {
  const { data } = await api.get<{ settings: AdminSettings }>(`${A}/settings`, { ...opts, signal });
  return data.settings;
}
export async function updateAdminSettings(input: Partial<Record<keyof AdminSettings, string>>) {
  const { data } = await api.put<{ settings: AdminSettings }>(`${A}/settings`, input, opts);
  return data.settings;
}
export async function fetchAdminPages(signal?: AbortSignal) {
  const { data } = await api.get<{ pages: { key: PageKey; page: AdminPage | null }[] }>(
    `${A}/pages`,
    { ...opts, signal },
  );
  return data.pages;
}
export async function upsertAdminPage(
  key: PageKey,
  input: Omit<AdminPage, 'key' | 'updatedAt'>,
): Promise<AdminPage> {
  const { data } = await api.put<{ page: AdminPage }>(`${A}/pages/${key}`, input, opts);
  return data.page;
}

import type { DeliveryType } from './order';

export type OrderStatus =
  'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type OrderSource = 'WEBSITE' | 'WHATSAPP';

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: 'ADMIN' | 'CUSTOMER';
}

export interface UserRef {
  id: string;
  fullName: string;
}

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  source: OrderSource;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  wilayaCode: number;
  wilayaName: string;
  deliveryType: DeliveryType;
  total: string;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
}

export interface AdminOrderItem {
  id: string;
  productId: string | null;
  variantId: string | null;
  productNameAr: string;
  productNameFr: string;
  variantNameAr: string;
  variantNameFr: string;
  sku: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
}

export interface StatusHistoryEntry {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
  changedBy: UserRef | null;
}

export interface StockMovementRow {
  id: string;
  variantId: string;
  type: 'ORDER_CONFIRMED' | 'ORDER_CANCELLED' | 'MANUAL_ADJUSTMENT';
  quantity: number;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  source: OrderSource;
  status: OrderStatus;
  paymentMethod: 'COD';
  customerName: string;
  customerPhone: string;
  wilayaCode: number;
  wilayaName: string;
  commune: string;
  address: string;
  customerNote: string | null;
  deliveryType: DeliveryType;
  subtotal: string;
  deliveryFee: string;
  total: string;
  internalNote: string | null;
  cancellationReason: string | null;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: UserRef | null;
  items: AdminOrderItem[];
  statusHistory: StatusHistoryEntry[];
  stockMovements: StockMovementRow[];
  allowedTransitions: OrderStatus[];
}

export interface OrderListQuery {
  page?: number;
  status?: OrderStatus;
  source?: OrderSource;
  search?: string;
  from?: string;
  to?: string;
}

export interface RevenueFigures {
  deliveredOrders: number;
  revenue: string;
  collected: string;
}

export interface DashboardSummary {
  generatedAt: string;
  ordersByStatus: Record<OrderStatus, number>;
  newOrders7d: Record<OrderSource, number>;
  revenue: { last30Days: RevenueFigures; allTime: RevenueFigures };
  products: { published: number; unpublished: number };
  lowStock: {
    threshold: number;
    variants: {
      id: string;
      sku: string;
      nameFr: string;
      nameAr: string;
      stockQuantity: number;
      product: { id: string; nameFr: string; nameAr: string; slug: string };
    }[];
  };
  recentOrders: Pick<
    AdminOrderRow,
    | 'id'
    | 'orderNumber'
    | 'source'
    | 'status'
    | 'customerName'
    | 'wilayaName'
    | 'total'
    | 'createdAt'
  >[];
}

export interface AdminDeliveryRate {
  wilayaCode: number;
  nameAr: string;
  nameFr: string;
  homeFee: string;
  stopDeskFee: string | null;
  isActive: boolean;
  updatedAt: string;
}

export interface AdminWilaya {
  code: number;
  nameFr: string;
  nameAr: string;
  rate: AdminDeliveryRate | null;
}

export interface AdminSettings {
  storeNameAr: string;
  storeNameFr: string;
  whatsappNumber: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  addressAr: string | null;
  addressFr: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
  updatedAt: string;
}

export type PageKey = 'ABOUT' | 'FAQ' | 'SHIPPING' | 'RETURNS' | 'PRIVACY' | 'TERMS';

export interface AdminPage {
  key: PageKey;
  titleAr: string;
  titleFr: string;
  contentAr: string;
  contentFr: string;
  isPublished: boolean;
  updatedAt: string;
}

export interface AdminProductRow {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  isPublished: boolean;
  variants: {
    id: string;
    sku: string;
    nameAr: string;
    nameFr: string;
    price: string;
    stockQuantity: number;
    isActive: boolean;
  }[];
}

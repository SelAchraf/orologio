export type DeliveryType = 'HOME' | 'STOP_DESK';

export interface DeliveryRate {
  wilayaCode: number;
  nameAr: string;
  nameFr: string;
  homeFee: string;
  stopDeskFee: string | null;
}

/** A commune of the reference list (D-051); `code` is the ONS administrative code. */
export interface Commune {
  code: number;
  nameFr: string;
  nameAr: string;
}

export interface LineItemInput {
  variantId: string;
  quantity: number;
}

export interface DeliveryInput {
  wilayaCode: number;
  deliveryType: DeliveryType;
}

export interface QuoteItem {
  variantId: string;
  productId: string;
  slug: string;
  productNameAr: string;
  productNameFr: string;
  variantNameAr: string;
  variantNameFr: string;
  sku: string;
  imageUrl: string | null;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  availableQuantity: number;
  insufficientStock: boolean;
}

export interface Quote {
  items: QuoteItem[];
  unavailableVariantIds: string[];
  subtotal: string;
  delivery: (DeliveryInput & { wilayaNameFr: string; wilayaNameAr: string }) | null;
  deliveryFee: string | null;
  total: string | null;
}

export interface CreateOrderInput {
  clientRequestId: string;
  items: LineItemInput[];
  customer: {
    fullName: string;
    phone: string;
    communeCode: number;
    /** Home delivery only; never sent for stop desk (D-051). */
    address?: string;
    note?: string;
  };
  delivery: DeliveryInput;
}

export interface OrderItem {
  productNameAr: string;
  productNameFr: string;
  variantNameAr: string;
  variantNameFr: string;
  sku: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
}

export interface Order {
  orderNumber: string;
  status: 'PENDING';
  paymentMethod: 'COD';
  customerName: string;
  customerPhone: string;
  wilayaCode: number;
  wilayaName: string;
  /** French name of the commune (snapshot); the confirmation page shows the stored localized name. */
  commune: string;
  communeCode: number | null;
  /** Null for a stop-desk order (D-051). */
  address: string | null;
  customerNote: string | null;
  deliveryType: DeliveryType;
  subtotal: string;
  deliveryFee: string;
  total: string;
  createdAt: string;
  items: OrderItem[];
}

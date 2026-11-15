export type DeliveryType = 'HOME' | 'STOP_DESK';

export interface DeliveryRate {
  wilayaCode: number;
  nameAr: string;
  nameFr: string;
  homeFee: string;
  stopDeskFee: string | null;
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
    commune: string;
    address: string;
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
  commune: string;
  address: string;
  customerNote: string | null;
  deliveryType: DeliveryType;
  subtotal: string;
  deliveryFee: string;
  total: string;
  createdAt: string;
  items: OrderItem[];
}

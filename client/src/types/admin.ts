import type {
  AttributeRef,
  AttributeValueRef,
  Brand,
  Category,
  Gender,
  ProductImage,
  Variant,
} from './catalog';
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
  addressMapsUrl: string | null;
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

// Catalog management
export interface AdminCategory {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  descriptionAr: string | null;
  descriptionFr: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
  _count: { products: number };
}

/** Attribute with every value and how many products use each value (D-027). */
export interface AdminAttribute extends AttributeRef {
  allowMultiple: boolean;
  updatedAt: string;
  values: (AttributeValueRef & { _count: { products: number } })[];
}

export interface AdminBrand {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  isActive: boolean;
  updatedAt: string;
  _count: { products: number };
}

/** Full admin product: every variant (active or not) and the publication state. */
export interface AdminProduct {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  descriptionAr: string;
  descriptionFr: string;
  gender: Gender;
  isPublished: boolean;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  brand: Brand | null;
  categories: Pick<Category, 'id' | 'slug' | 'nameAr' | 'nameFr'>[];
  attributeValues: (AttributeValueRef & { attribute: AttributeRef })[];
  images: ProductImage[];
  variants: Variant[];
}

export interface ProductInput {
  nameAr: string;
  nameFr: string;
  slug?: string;
  descriptionAr: string;
  descriptionFr: string;
  /** Legacy column; the admin form sets Gender through `attributeValueIds` instead (D-027). */
  gender?: Gender;
  brandId: string | null;
  categoryIds: string[];
  attributeValueIds: string[];
  isFeatured: boolean;
}

export interface VariantInput {
  sku: string;
  nameAr: string;
  nameFr: string;
  price: string;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface ProductListQuery {
  page?: number;
  search?: string;
  isPublished?: 'true' | 'false';
  categoryId?: string;
  brandId?: string;
}

export interface StockRow {
  id: string;
  sku: string;
  nameAr: string;
  nameFr: string;
  price: string;
  stockQuantity: number;
  isActive: boolean;
  updatedAt: string;
  product: {
    id: string;
    slug: string;
    nameAr: string;
    nameFr: string;
    isPublished: boolean;
    /** The product's first image, for the thumbnail. */
    image: { url: string } | null;
  };
}

export interface StockMovement {
  id: string;
  variantId: string;
  orderId: string | null;
  type: StockMovementRow['type'];
  quantity: number;
  note: string | null;
  createdAt: string;
  createdBy: UserRef | null;
  variant: {
    sku: string;
    nameFr: string;
    nameAr: string;
    /** The variant's current stock, not the stock at the time of the movement. */
    stockQuantity: number;
    product: { id: string; nameFr: string; nameAr: string; image: { url: string } | null };
  };
}

export interface StockMovementsQuery {
  page?: number;
  search?: string;
  type?: StockMovement['type'];
  productId?: string;
}

export interface InventoryQuery {
  page?: number;
  search?: string;
  lowStock?: 'true';
  productId?: string;
}

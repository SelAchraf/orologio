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
/** Sales channels (D-034). */
export type OrderSource = 'WEBSITE' | 'BOUTIQUE';
export type PaymentMethod = 'COD' | 'CASH' | 'CARD';
/** Website deliveries, or IN_STORE for a boutique sale. */
export type OrderDeliveryType = DeliveryType | 'IN_STORE';

/** Roles that can sign in to the admin panel (D-040, D-042). SUPER_ADMIN is the boutique owner. */
export type StaffRole = 'SUPER_ADMIN' | 'ADMIN' | 'SELLER';
/** Roles the panel can give; SUPER_ADMIN is never assigned (D-042). */
export type AssignableRole = Exclude<StaffRole, 'SUPER_ADMIN'>;

export interface AdminUser {
  id: string;
  /** Sign-in identifier (D-041). */
  username: string;
  fullName: string;
  /** Local Algerian form, or a `pending-…` placeholder while `phoneMissing` (D-041). */
  phone: string;
  /** Contact only (D-041). */
  email: string | null;
  role: StaffRole;
  /** True until the person replaces a password set by an admin (D-040). */
  mustChangePassword: boolean;
  /** True while the account still has the placeholder phone from the D-041 migration. */
  phoneMissing: boolean;
}

/** A staff account in the Utilisateurs list (D-040). Never carries the password hash. */
export interface AdminUserRow extends AdminUser {
  isActive: boolean;
  /** Whether the signed-in user may change this account; false opens it read-only (D-042). */
  canManage: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminUserDetail extends AdminUserRow {
  /** Recorded orders, status changes or stock movements: the account can only be deactivated. */
  hasHistory: boolean;
}

export interface UserListQuery {
  page?: number;
  search?: string;
  role?: StaffRole;
  status?: 'active' | 'inactive';
}

export interface UserInput {
  username: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: AssignableRole;
}

/** What a user may change on their own account (D-041). */
export interface ProfileInput {
  fullName?: string;
  phone?: string;
  email?: string | null;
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
  paymentMethod: PaymentMethod;
  /** Null only for boutique sales, where the customer is optional and nothing is delivered. */
  customerName: string | null;
  customerPhone: string | null;
  wilayaCode: number | null;
  wilayaName: string | null;
  deliveryType: OrderDeliveryType;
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
  type: 'ORDER_CONFIRMED' | 'ORDER_CANCELLED' | 'MANUAL_ADJUSTMENT' | 'BOUTIQUE_SALE';
  quantity: number;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  source: OrderSource;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  customerName: string | null;
  customerPhone: string | null;
  wilayaCode: number | null;
  wilayaName: string | null;
  commune: string | null;
  address: string | null;
  customerNote: string | null;
  deliveryType: OrderDeliveryType;
  subtotal: string;
  discount: string;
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
  pageSize?: number;
}

/** DELIVERED orders only; revenue = subtotal − discount (fees excluded), collected = total. */
export interface RevenueFigures {
  deliveredOrders: number;
  revenue: string;
  collected: string;
  /** revenue ÷ deliveredOrders ("panier moyen"), "0" without sales. */
  averageOrder: string;
}

export interface RevenueBreakdown extends RevenueFigures {
  byChannel: {
    WEBSITE: RevenueFigures;
    BOUTIQUE: RevenueFigures & { byPayment: Record<'CASH' | 'CARD', RevenueFigures> };
  };
}

export interface DashboardTrendDay {
  /** `YYYY-MM-DD`, Algiers calendar day. */
  date: string;
  WEBSITE: { sales: number; revenue: string };
  BOUTIQUE: { sales: number; revenue: string };
}

export interface DashboardSummary {
  generatedAt: string;
  ordersByStatus: Record<OrderStatus, number>;
  newOrders7d: Record<OrderSource, number>;
  revenue: {
    today: RevenueBreakdown;
    last30Days: RevenueBreakdown;
    previous30Days: RevenueBreakdown;
    allTime: RevenueBreakdown;
  };
  /** Work waiting for staff (dashboard.service `workQueue`). */
  queue: {
    oldestPendingAt: string | null;
    stalePending: number;
    staleAfterHours: number;
    pendingShortStock: number;
    codToCollect: string;
    outOfStock: number;
  };
  /** Delivered revenue per Algiers day, last 30 days, oldest first. */
  trend: DashboardTrendDay[];
  topProducts30d: {
    id: string;
    nameFr: string;
    nameAr: string;
    imageUrl: string | null;
    quantity: number;
    revenue: string;
  }[];
  website30d: {
    created: number;
    delivered: number;
    cancelled: number;
    open: number;
    /** delivered ÷ (delivered + cancelled), in %; null while none is settled. */
    deliveryRate: number | null;
  };
  topWilayas30d: { wilayaCode: number; wilayaName: string; orders: number; total: string }[];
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
    | 'paymentMethod'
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

/** An FAQ question as the admin edits it (D-037). */
export interface AdminFaqItem {
  id: string;
  questionFr: string;
  questionAr: string;
  answerFr: string;
  answerAr: string;
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string;
}

export type FaqItemInput = Omit<AdminFaqItem, 'id' | 'sortOrder' | 'updatedAt'>;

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
  variants: AdminVariant[];
}

/** Supplier barcode of a variant (D-043); admin payloads only. */
export interface VariantBarcode {
  id: string;
  code: string;
}

export interface AdminVariant extends Variant {
  barcodes: VariantBarcode[];
}

/** How a scan or search term matched a variant (D-043). */
export type MatchedBy = 'SKU' | 'BARCODE' | 'TEXT';

/** Owner named in a 409 BARCODE_IN_USE (or a SKU clash) response. */
export interface CodeOwner {
  sku: string;
  productNameFr: string;
  productNameAr: string;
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
  /** Supplier barcodes, sent only when creating a variant (D-043). */
  barcodes?: string[];
}

export interface ProductListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  isPublished?: 'true' | 'false';
  isFeatured?: 'true' | 'false';
  categoryId?: string;
  brandId?: string;
}

/** How many products are featured, and the most allowed at once (D-039). */
export interface FeaturedSlots {
  count: number;
  max: number;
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
  /** Present on inventory search results: exact SKU/barcode matches come first (D-043). */
  matchedBy?: MatchedBy;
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

/** Variant row from the boutique lookup (GET /admin/boutique-sales/variants). */
export interface BoutiqueVariant {
  id: string;
  sku: string;
  nameAr: string;
  nameFr: string;
  price: string;
  stockQuantity: number;
  matchedBy: MatchedBy;
  product: {
    id: string;
    nameAr: string;
    nameFr: string;
    brand: string | null;
    imageUrl: string | null;
  };
}

export interface BoutiqueSaleInput {
  clientRequestId: string;
  lines: { variantId: string; quantity: number }[];
  paymentMethod: 'CASH' | 'CARD';
  discount?: string;
  customerName?: string;
  customerPhone?: string;
  internalNote?: string;
}

/** A recorded boutique sale, as returned by POST /admin/boutique-sales. */
export interface BoutiqueSale {
  id: string;
  orderNumber: string;
  source: 'BOUTIQUE';
  status: OrderStatus;
  paymentMethod: 'CASH' | 'CARD';
  customerName: string | null;
  customerPhone: string | null;
  subtotal: string;
  discount: string;
  total: string;
  internalNote: string | null;
  createdAt: string;
  deliveredAt: string | null;
  createdBy: UserRef | null;
  items: Omit<AdminOrderItem, 'id' | 'productId' | 'variantId'>[];
}

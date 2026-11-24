import { api } from './api';
import type { PageMeta } from '@/types/catalog';
import type {
  AdminAttribute,
  AdminBrand,
  AdminCategory,
  AdminDeliveryRate,
  AdminOrder,
  AdminOrderRow,
  AdminFaqItem,
  AdminPage,
  FaqItemInput,
  AdminProduct,
  AdminSettings,
  AdminUser,
  AdminUserDetail,
  AdminUserRow,
  ProfileInput,
  UserInput,
  UserListQuery,
  AdminWilaya,
  BoutiqueSale,
  BoutiqueSaleInput,
  BoutiqueVariant,
  DashboardSummary,
  InventoryQuery,
  OrderListQuery,
  OrderStatus,
  PageKey,
  ProductInput,
  FeaturedSlots,
  ProductListQuery,
  StockMovement,
  StockMovementsQuery,
  StockRow,
  VariantBarcode,
  VariantInput,
} from '@/types/admin';

const A = '/v1/admin';
/** Cookie-authenticated requests; credentials matter only when the API is on another origin. */
const opts = { withCredentials: true } as const;

const id = encodeURIComponent;
/** Drops empty filters so the API's strict query validation is not handed blank strings. */
function clean(query: object) {
  return Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== ''));
}

// Auth
/** Sign-in by username (D-041). */
export async function adminLogin(username: string, password: string): Promise<AdminUser> {
  const { data } = await api.post<{ user: AdminUser }>(
    `${A}/auth/login`,
    { username, password },
    opts,
  );
  return data.user;
}
export async function adminLogout(): Promise<void> {
  await api.post(`${A}/auth/logout`, undefined, opts);
}
/** In-flight `/auth/me`, shared so the admin layout and its child loaders ask only once. */
let meInFlight: Promise<AdminUser> | null = null;

/**
 * The signed-in user. Calls made while one is in flight share it: the layout loader and an
 * admin-only child loader run in parallel on every navigation and both need the role.
 */
export function adminMe(): Promise<AdminUser> {
  meInFlight ??= api
    .get<{ user: AdminUser }>(`${A}/auth/me`, opts)
    .then(({ data }) => data.user)
    .finally(() => {
      meInFlight = null;
    });
  return meInFlight;
}
export async function updateMe(input: ProfileInput): Promise<AdminUser> {
  const { data } = await api.patch<{ user: AdminUser }>(`${A}/auth/me`, input, opts);
  return data.user;
}
export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<AdminUser> {
  const { data } = await api.post<{ user: AdminUser }>(
    `${A}/auth/password`,
    { currentPassword, newPassword },
    opts,
  );
  return data.user;
}

/** The super admin's own username, confirmed with the current password (D-042). */
export async function changeOwnUsername(
  username: string,
  currentPassword: string,
): Promise<AdminUser> {
  const { data } = await api.patch<{ user: AdminUser }>(
    `${A}/auth/username`,
    { username, currentPassword },
    opts,
  );
  return data.user;
}

// Users (D-040)
export async function fetchUsers(
  query: UserListQuery,
  signal?: AbortSignal,
): Promise<{ users: AdminUserRow[]; meta: PageMeta }> {
  const { data } = await api.get<{ users: AdminUserRow[]; meta: PageMeta }>(`${A}/users`, {
    ...opts,
    params: clean(query),
    signal,
  });
  return data;
}
export async function fetchUser(userId: string, signal?: AbortSignal): Promise<AdminUserDetail> {
  const { data } = await api.get<{ user: AdminUserDetail }>(`${A}/users/${id(userId)}`, {
    ...opts,
    signal,
  });
  return data.user;
}
export async function createUser(
  input: UserInput & { password: string },
): Promise<AdminUserDetail> {
  const { data } = await api.post<{ user: AdminUserDetail }>(`${A}/users`, input, opts);
  return data.user;
}
export async function updateUser(
  userId: string,
  input: Partial<UserInput & { isActive: boolean }>,
): Promise<AdminUserDetail> {
  const { data } = await api.patch<{ user: AdminUserDetail }>(
    `${A}/users/${id(userId)}`,
    input,
    opts,
  );
  return data.user;
}
export async function resetUserPassword(
  userId: string,
  password: string,
): Promise<AdminUserDetail> {
  const { data } = await api.post<{ user: AdminUserDetail }>(
    `${A}/users/${id(userId)}/password`,
    { password },
    opts,
  );
  return data.user;
}
export async function deleteUser(userId: string): Promise<void> {
  await api.delete(`${A}/users/${id(userId)}`, opts);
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
  const { data } = await api.get<{ orders: AdminOrderRow[]; meta: PageMeta }>(`${A}/orders`, {
    ...opts,
    params: clean(query),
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

// Boutique sales (D-034)
export async function searchBoutiqueVariants(
  search: string,
  signal?: AbortSignal,
): Promise<BoutiqueVariant[]> {
  const { data } = await api.get<{ variants: BoutiqueVariant[] }>(`${A}/boutique-sales/variants`, {
    ...opts,
    params: { search },
    signal,
  });
  return data.variants;
}
export async function createBoutiqueSale(input: BoutiqueSaleInput): Promise<BoutiqueSale> {
  const { data } = await api.post<{ sale: BoutiqueSale }>(`${A}/boutique-sales`, input, opts);
  return data.sale;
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

// FAQ questions (D-037)
export async function fetchAdminFaq(signal?: AbortSignal): Promise<AdminFaqItem[]> {
  const { data } = await api.get<{ items: AdminFaqItem[] }>(`${A}/faq`, { ...opts, signal });
  return data.items;
}
export async function createFaqItem(input: FaqItemInput): Promise<AdminFaqItem> {
  const { data } = await api.post<{ item: AdminFaqItem }>(`${A}/faq`, input, opts);
  return data.item;
}
export async function updateFaqItem(itemId: string, input: FaqItemInput): Promise<AdminFaqItem> {
  const { data } = await api.put<{ item: AdminFaqItem }>(`${A}/faq/${id(itemId)}`, input, opts);
  return data.item;
}
export async function deleteFaqItem(itemId: string): Promise<void> {
  await api.delete(`${A}/faq/${id(itemId)}`, opts);
}
export async function reorderFaqItems(ids: string[]): Promise<AdminFaqItem[]> {
  const { data } = await api.put<{ items: AdminFaqItem[] }>(`${A}/faq/reorder`, { ids }, opts);
  return data.items;
}

// Catalog: products
export async function fetchAdminProducts(
  query: ProductListQuery,
  signal?: AbortSignal,
): Promise<{ products: AdminProduct[]; meta: PageMeta; featured: FeaturedSlots }> {
  const { data } = await api.get<{
    products: AdminProduct[];
    meta: PageMeta;
    featured: FeaturedSlots;
  }>(`${A}/products`, {
    ...opts,
    params: clean(query),
    signal,
  });
  return data;
}
export async function fetchAdminProduct(
  productId: string,
  signal?: AbortSignal,
): Promise<AdminProduct> {
  const { data } = await api.get<{ product: AdminProduct }>(`${A}/products/${id(productId)}`, {
    ...opts,
    signal,
  });
  return data.product;
}
export async function createProduct(
  input: ProductInput & { variants: (VariantInput & { stockQuantity: number })[] },
): Promise<AdminProduct> {
  const { data } = await api.post<{ product: AdminProduct }>(`${A}/products`, input, opts);
  return data.product;
}
export async function updateProduct(
  productId: string,
  input: Partial<ProductInput & { isPublished: boolean }>,
): Promise<AdminProduct> {
  const { data } = await api.patch<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}`,
    input,
    opts,
  );
  return data.product;
}
export async function deleteProduct(productId: string): Promise<void> {
  await api.delete(`${A}/products/${id(productId)}`, opts);
}

// Catalog: variants (stock changes go through inventory adjustments)
export async function addVariant(
  productId: string,
  input: VariantInput & { stockQuantity: number },
): Promise<AdminProduct> {
  const { data } = await api.post<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}/variants`,
    input,
    opts,
  );
  return data.product;
}
export async function updateVariant(
  productId: string,
  variantId: string,
  input: Partial<VariantInput>,
): Promise<AdminProduct> {
  const { data } = await api.patch<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}/variants/${id(variantId)}`,
    input,
    opts,
  );
  return data.product;
}
export async function deleteVariant(productId: string, variantId: string): Promise<AdminProduct> {
  const { data } = await api.delete<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}/variants/${id(variantId)}`,
    opts,
  );
  return data.product;
}

// Catalog: variant barcodes (D-043)
export async function addVariantBarcode(
  productId: string,
  variantId: string,
  code: string,
): Promise<VariantBarcode & { createdAt: string }> {
  const { data } = await api.post<{ barcode: VariantBarcode & { createdAt: string } }>(
    `${A}/products/${id(productId)}/variants/${id(variantId)}/barcodes`,
    { code },
    opts,
  );
  return data.barcode;
}
export async function deleteVariantBarcode(
  productId: string,
  variantId: string,
  barcodeId: string,
): Promise<void> {
  await api.delete(
    `${A}/products/${id(productId)}/variants/${id(variantId)}/barcodes/${id(barcodeId)}`,
    opts,
  );
}

// Catalog: images
export async function uploadProductImage(
  productId: string,
  file: File,
  input: { altFr?: string; altAr?: string; variantId?: string | null },
): Promise<AdminProduct> {
  const form = new FormData();
  form.append('image', file);
  if (input.altFr) form.append('altFr', input.altFr);
  if (input.altAr) form.append('altAr', input.altAr);
  if (input.variantId) form.append('variantId', input.variantId);
  const { data } = await api.post<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}/images`,
    form,
    { ...opts, timeout: 60_000 },
  );
  return data.product;
}
export async function updateProductImage(
  productId: string,
  imageId: string,
  input: { altFr?: string | null; altAr?: string | null; variantId?: string | null },
): Promise<AdminProduct> {
  const { data } = await api.patch<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}/images/${id(imageId)}`,
    input,
    opts,
  );
  return data.product;
}
export async function reorderProductImages(
  productId: string,
  imageIds: string[],
): Promise<AdminProduct> {
  const { data } = await api.post<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}/images/reorder`,
    { imageIds },
    opts,
  );
  return data.product;
}
export async function deleteProductImage(
  productId: string,
  imageId: string,
): Promise<AdminProduct> {
  const { data } = await api.delete<{ product: AdminProduct }>(
    `${A}/products/${id(productId)}/images/${id(imageId)}`,
    opts,
  );
  return data.product;
}

// Catalog: categories and brands
export interface CategoryInput {
  nameAr: string;
  nameFr: string;
  slug?: string;
  /** null clears the description on update; omit it on create. */
  descriptionAr?: string | null;
  descriptionFr?: string | null;
  sortOrder: number;
  isActive: boolean;
}
export async function fetchAdminCategories(signal?: AbortSignal): Promise<AdminCategory[]> {
  const { data } = await api.get<{ categories: AdminCategory[] }>(`${A}/categories`, {
    ...opts,
    signal,
  });
  return data.categories;
}
export async function fetchAdminCategory(
  categoryId: string,
  signal?: AbortSignal,
): Promise<AdminCategory> {
  const { data } = await api.get<{ category: AdminCategory }>(`${A}/categories/${id(categoryId)}`, {
    ...opts,
    signal,
  });
  return data.category;
}
export async function createCategory(input: CategoryInput): Promise<AdminCategory> {
  const { data } = await api.post<{ category: AdminCategory }>(`${A}/categories`, input, opts);
  return data.category;
}
export async function updateCategory(
  categoryId: string,
  input: Partial<CategoryInput>,
): Promise<AdminCategory> {
  const { data } = await api.patch<{ category: AdminCategory }>(
    `${A}/categories/${id(categoryId)}`,
    input,
    opts,
  );
  return data.category;
}
export async function deleteCategory(categoryId: string): Promise<void> {
  await api.delete(`${A}/categories/${id(categoryId)}`, opts);
}
export async function uploadCategoryImage(categoryId: string, file: File): Promise<AdminCategory> {
  const form = new FormData();
  form.append('image', file);
  const { data } = await api.put<{ category: AdminCategory }>(
    `${A}/categories/${id(categoryId)}/image`,
    form,
    { ...opts, timeout: 60_000 },
  );
  return data.category;
}
export async function removeCategoryImage(categoryId: string): Promise<AdminCategory> {
  const { data } = await api.delete<{ category: AdminCategory }>(
    `${A}/categories/${id(categoryId)}/image`,
    opts,
  );
  return data.category;
}

// Catalog: attributes (D-027)
export interface AttributeInput {
  name: string;
  nameAr: string;
  slug?: string;
  allowMultiple: boolean;
  sortOrder: number;
}
export interface AttributeValueInput {
  label: string;
  labelAr: string;
  slug?: string;
  sortOrder: number;
}
export async function fetchAdminAttributes(signal?: AbortSignal): Promise<AdminAttribute[]> {
  const { data } = await api.get<{ attributes: AdminAttribute[] }>(`${A}/attributes`, {
    ...opts,
    signal,
  });
  return data.attributes;
}
export async function fetchAdminAttribute(
  attributeId: string,
  signal?: AbortSignal,
): Promise<AdminAttribute> {
  const { data } = await api.get<{ attribute: AdminAttribute }>(
    `${A}/attributes/${id(attributeId)}`,
    { ...opts, signal },
  );
  return data.attribute;
}
export async function createAttribute(input: AttributeInput): Promise<AdminAttribute> {
  const { data } = await api.post<{ attribute: AdminAttribute }>(`${A}/attributes`, input, opts);
  return data.attribute;
}
export async function updateAttribute(
  attributeId: string,
  input: Partial<AttributeInput>,
): Promise<AdminAttribute> {
  const { data } = await api.patch<{ attribute: AdminAttribute }>(
    `${A}/attributes/${id(attributeId)}`,
    input,
    opts,
  );
  return data.attribute;
}
export async function deleteAttribute(attributeId: string): Promise<void> {
  await api.delete(`${A}/attributes/${id(attributeId)}`, opts);
}
export async function createAttributeValue(
  attributeId: string,
  input: AttributeValueInput,
): Promise<AdminAttribute> {
  const { data } = await api.post<{ attribute: AdminAttribute }>(
    `${A}/attributes/${id(attributeId)}/values`,
    input,
    opts,
  );
  return data.attribute;
}
export async function updateAttributeValue(
  attributeId: string,
  valueId: string,
  input: Partial<AttributeValueInput>,
): Promise<AdminAttribute> {
  const { data } = await api.patch<{ attribute: AdminAttribute }>(
    `${A}/attributes/${id(attributeId)}/values/${id(valueId)}`,
    input,
    opts,
  );
  return data.attribute;
}
export async function deleteAttributeValue(attributeId: string, valueId: string): Promise<void> {
  await api.delete(`${A}/attributes/${id(attributeId)}/values/${id(valueId)}`, opts);
}

export interface BrandInput {
  name: string;
  slug?: string;
  isActive: boolean;
}
export async function fetchAdminBrands(signal?: AbortSignal): Promise<AdminBrand[]> {
  const { data } = await api.get<{ brands: AdminBrand[] }>(`${A}/brands`, { ...opts, signal });
  return data.brands;
}
export async function createBrand(input: BrandInput): Promise<AdminBrand> {
  const { data } = await api.post<{ brand: AdminBrand }>(`${A}/brands`, input, opts);
  return data.brand;
}
export async function updateBrand(
  brandId: string,
  input: Partial<BrandInput>,
): Promise<AdminBrand> {
  const { data } = await api.patch<{ brand: AdminBrand }>(
    `${A}/brands/${id(brandId)}`,
    input,
    opts,
  );
  return data.brand;
}
export async function deleteBrand(brandId: string): Promise<void> {
  await api.delete(`${A}/brands/${id(brandId)}`, opts);
}

/** Uploads or replaces a brand logo (validated server-side, stored in Cloudinary). */
export async function uploadBrandImage(brandId: string, file: File): Promise<AdminBrand> {
  const form = new FormData();
  form.append('image', file);
  const { data } = await api.put<{ brand: AdminBrand }>(`${A}/brands/${id(brandId)}/image`, form, {
    ...opts,
    timeout: 60_000,
  });
  return data.brand;
}

export async function removeBrandImage(brandId: string): Promise<AdminBrand> {
  const { data } = await api.delete<{ brand: AdminBrand }>(
    `${A}/brands/${id(brandId)}/image`,
    opts,
  );
  return data.brand;
}

// Inventory
export async function fetchInventory(
  query: InventoryQuery,
  signal?: AbortSignal,
): Promise<{ variants: StockRow[]; meta: PageMeta }> {
  const { data } = await api.get<{ variants: StockRow[]; meta: PageMeta }>(`${A}/inventory`, {
    ...opts,
    params: clean(query),
    signal,
  });
  return data;
}
export async function fetchStockMovements(
  query: StockMovementsQuery,
  signal?: AbortSignal,
): Promise<{ movements: StockMovement[]; meta: PageMeta }> {
  const { data } = await api.get<{ movements: StockMovement[]; meta: PageMeta }>(
    `${A}/inventory/movements`,
    { ...opts, params: clean(query), signal },
  );
  return data;
}
export async function adjustStock(input: {
  variantId: string;
  quantity: number;
  note?: string;
}): Promise<{ variant: StockRow; movement: StockMovement }> {
  const { data } = await api.post<{ variant: StockRow; movement: StockMovement }>(
    `${A}/inventory/adjustments`,
    input,
    opts,
  );
  return data;
}

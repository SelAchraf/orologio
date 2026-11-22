export type Gender = 'MEN' | 'WOMEN' | 'UNISEX';

export interface Brand {
  id: string;
  slug: string;
  name: string;
  /** Logo URL; null until the store uploads one. */
  imageUrl: string | null;
}

export interface Category {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  descriptionAr: string | null;
  descriptionFr: string | null;
  imageUrl: string | null;
  sortOrder: number;
  /** Published products in the category (public list only). */
  productCount: number;
}

/** A filterable attribute such as Gender or Movement (D-027). `name`/`label` are French. */
export interface AttributeRef {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  sortOrder: number;
}

export interface AttributeValueRef {
  id: string;
  slug: string;
  label: string;
  labelAr: string;
  sortOrder: number;
}

/** Attribute with its values and how many products each value would match (GET /attributes). */
export interface AttributeFacet extends AttributeRef {
  allowMultiple: boolean;
  values: (AttributeValueRef & { count: number })[];
}

/** Attribute slug -> selected value slugs, e.g. { gender: ['men', 'unisex'] }. */
export type AttributeFilters = Record<string, string[]>;

export interface ProductImage {
  id: string;
  url: string;
  altAr: string | null;
  altFr: string | null;
  sortOrder: number;
  /**
   * Variant this image shows; null = shared by every variant (D-029). Sent on product detail
   * responses only, so it is absent on list and card data.
   */
  variantId?: string | null;
}

export interface Variant {
  id: string;
  sku: string;
  nameAr: string;
  nameFr: string;
  price: string;
  stockQuantity: number;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface Product {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  descriptionAr: string;
  descriptionFr: string;
  gender: Gender;
  isFeatured: boolean;
  publishedAt: string | null;
  brand: Brand | null;
  categories: Pick<Category, 'id' | 'slug' | 'nameAr' | 'nameFr'>[];
  attributeValues: (AttributeValueRef & { attribute: AttributeRef })[];
  images: ProductImage[];
  variants: Variant[];
  priceFrom: string | null;
  inStock: boolean;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

export interface ProductQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
  inStock?: boolean;
  featured?: boolean;
  sort?: SortOption;
  /** Sent as one query parameter per attribute: ?gender=men,unisex (D-027). */
  attributes?: AttributeFilters;
}

export interface StoreSettings {
  storeNameAr: string;
  storeNameFr: string;
  whatsappNumber: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  addressAr: string | null;
  addressFr: string | null;
  /** Google Maps link for the address; null means the footer searches Maps for the address. */
  addressMapsUrl: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
}

export type PageKey = 'ABOUT' | 'FAQ' | 'SHIPPING' | 'RETURNS' | 'PRIVACY' | 'TERMS';

export interface InfoPage {
  key: PageKey;
  titleAr: string;
  titleFr: string;
  contentAr: string;
  contentFr: string;
  updatedAt: string;
}

/** A published FAQ question (D-037), sent with the FAQ page. */
export interface FaqItem {
  id: string;
  questionFr: string;
  questionAr: string;
  answerFr: string;
  answerAr: string;
}

/** A published information page, for the links between pages. */
export interface PageLink {
  key: PageKey;
  titleFr: string;
  titleAr: string;
}

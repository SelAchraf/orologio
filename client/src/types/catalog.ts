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
}

export interface ProductImage {
  id: string;
  url: string;
  altAr: string | null;
  altFr: string | null;
  sortOrder: number;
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
  gender?: Gender;
  minPrice?: string;
  maxPrice?: string;
  inStock?: boolean;
  featured?: boolean;
  sort?: SortOption;
}

export interface StoreSettings {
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

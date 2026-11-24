import type { Locale } from './i18n/locale';

/** Route builders; path segments are not localized, only the locale prefix changes. */
export const paths = {
  home: (l: Locale) => `/${l}`,
  shop: (l: Locale) => `/${l}/shop`,
  category: (l: Locale, slug: string) => `/${l}/shop/${slug}`,
  product: (l: Locale, slug: string) => `/${l}/product/${slug}`,
  page: (l: Locale, key: string) => `/${l}/pages/${key}`,
  cart: (l: Locale) => `/${l}/cart`,
  checkout: (l: Locale) => `/${l}/checkout`,
  order: (l: Locale, orderNumber: string) => `/${l}/order/${orderNumber}`,
};

export const adminPaths = {
  login: (l: Locale) => `/${l}/admin/login`,
  dashboard: (l: Locale) => `/${l}/admin`,
  orders: (l: Locale) => `/${l}/admin/orders`,
  boutique: (l: Locale) => `/${l}/admin/boutique`,
  order: (l: Locale, id: string) => `/${l}/admin/orders/${id}`,
  products: (l: Locale) => `/${l}/admin/products`,
  newProduct: (l: Locale) => `/${l}/admin/products/new`,
  product: (l: Locale, id: string) => `/${l}/admin/products/${id}`,
  categories: (l: Locale) => `/${l}/admin/categories`,
  newCategory: (l: Locale) => `/${l}/admin/categories/new`,
  category: (l: Locale, id: string) => `/${l}/admin/categories/${id}`,
  brands: (l: Locale) => `/${l}/admin/brands`,
  newBrand: (l: Locale) => `/${l}/admin/brands/new`,
  brand: (l: Locale, id: string) => `/${l}/admin/brands/${id}`,
  attributes: (l: Locale) => `/${l}/admin/attributes`,
  newAttribute: (l: Locale) => `/${l}/admin/attributes/new`,
  attribute: (l: Locale, id: string) => `/${l}/admin/attributes/${id}`,
  inventory: (l: Locale) => `/${l}/admin/inventory`,
  delivery: (l: Locale) => `/${l}/admin/delivery`,
  settings: (l: Locale) => `/${l}/admin/settings`,
  pages: (l: Locale) => `/${l}/admin/pages`,
  users: (l: Locale) => `/${l}/admin/users`,
  userNew: (l: Locale) => `/${l}/admin/users/new`,
  user: (l: Locale, id: string) => `/${l}/admin/users/${id}`,
  account: (l: Locale) => `/${l}/admin/account`,
  passwordSetup: (l: Locale) => `/${l}/admin/password`,
};

/** Swaps the locale prefix of the current pathname, keeping the rest of the URL. */
export function switchLocalePath(pathname: string, search: string, to: Locale) {
  const rest = pathname.replace(/^\/(fr|ar)(?=\/|$)/, '');
  return `/${to}${rest}${search}`;
}

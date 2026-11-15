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

/** Swaps the locale prefix of the current pathname, keeping the rest of the URL. */
export function switchLocalePath(pathname: string, search: string, to: Locale) {
  const rest = pathname.replace(/^\/(fr|ar)(?=\/|$)/, '');
  return `/${to}${rest}${search}`;
}

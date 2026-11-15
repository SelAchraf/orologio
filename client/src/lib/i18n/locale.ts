export const LOCALES = ['fr', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'fr';

export function isLocale(value: string | undefined): value is Locale {
  return value === 'fr' || value === 'ar';
}

export function directionOf(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'ar' ? 'fr' : 'ar';
}

/** Picks the localized field of an API object, e.g. pick(product, 'name', 'fr') -> product.nameFr */
export function pick<T, B extends string>(
  obj: T,
  base: B,
  locale: Locale,
): T extends Record<`${B}Fr` | `${B}Ar`, infer V> ? V : string | null {
  const key = `${base}${locale === 'ar' ? 'Ar' : 'Fr'}` as keyof T;
  return obj[key] as never;
}

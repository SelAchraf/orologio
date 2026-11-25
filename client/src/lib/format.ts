import type { Locale } from './i18n/locale';

const formatters: Record<Locale, Intl.NumberFormat> = {
  fr: new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 2 }),
  ar: new Intl.NumberFormat('ar-DZ', { maximumFractionDigits: 2, numberingSystem: 'latn' }),
};

/** Formats a DZD amount received from the API as a decimal string. */
export function formatPrice(amount: string | number, locale: Locale): string {
  const value = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(value)) return '';
  const number = formatters[locale].format(value);
  return locale === 'ar' ? `${number} د.ج` : `${number} DA`;
}

/** Formats a plain count (page numbers, result totals) the same way prices are formatted. */
export function formatNumber(value: number, locale: Locale): string {
  return formatters[locale].format(value);
}

/** Plural helper for the two supported languages (simple count-based rule). */
export function plural(count: number, singular: string, pluralForm: string) {
  return count === 1 ? singular : pluralForm;
}

/** DZD amount as the API accepts it: up to 10 digits and at most 2 decimals. */
export const MONEY_PATTERN = /^\d{1,10}(?:\.\d{1,2})?$/;

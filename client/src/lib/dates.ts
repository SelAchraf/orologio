import type { Locale } from './i18n/locale';

const formatters: Record<Locale, Intl.DateTimeFormat> = {
  fr: new Intl.DateTimeFormat('fr-DZ', { dateStyle: 'medium', timeStyle: 'short' }),
  ar: new Intl.DateTimeFormat('ar-DZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    numberingSystem: 'latn',
  }),
};

export function formatDateTime(iso: string, locale: Locale) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : formatters[locale].format(date);
}

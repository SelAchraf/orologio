import { useContext } from 'react';
import type { Key, Section } from './types';
import { I18nContext } from './context';

export function useLocale() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useLocale must be used within I18nProvider');
  return ctx;
}

/** Replaces {name} placeholders. */
export function interpolate(template: string, params?: Record<string, string | number>) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}

/** t('catalog', 'results', { count: 3 }) */
export function useT() {
  const { dict } = useLocale();
  return function t<S extends Section>(
    section: S,
    key: Key<S>,
    params?: Record<string, string | number>,
  ) {
    return interpolate(dict[section][key] as string, params);
  };
}

export { type Locale, LOCALES, DEFAULT_LOCALE, isLocale, otherLocale, pick } from './locale';

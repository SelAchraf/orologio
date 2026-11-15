import { useEffect, useMemo, type ReactNode } from 'react';
import { fr } from './fr';
import { ar } from './ar';
import type { Dictionary } from './types';
import { directionOf, type Locale } from './locale';
import { I18nContext } from './context';

const dictionaries: Record<Locale, Dictionary> = { fr, ar };

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(
    () => ({ locale, dir: directionOf(locale), dict: dictionaries[locale] }),
    [locale],
  );

  // Direction and language are applied at the document level so every component inherits them.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = value.dir;
  }, [locale, value.dir]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

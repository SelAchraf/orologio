import { createContext } from 'react';
import type { Dictionary } from './types';
import type { Locale } from './locale';

export interface I18nContextValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  dict: Dictionary;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

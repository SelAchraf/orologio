import { Navigate, Outlet, ScrollRestoration, useParams } from 'react-router';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n';
import { I18nProvider } from '@/lib/i18n/provider';

/** Validates the :locale segment and provides translations and direction to everything below. */
export function LocaleBoundary() {
  const { locale } = useParams();
  if (!isLocale(locale)) return <Navigate to={`/${DEFAULT_LOCALE}`} replace />;
  return (
    <I18nProvider locale={locale}>
      {/* A new page opens at the top; Back/Forward returns to where the reader was. In-page URL
          updates (shop filters and sort) pass `preventScrollReset` to keep their position. */}
      <ScrollRestoration />
      <Outlet />
    </I18nProvider>
  );
}

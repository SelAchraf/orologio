import { isRouteErrorResponse, Link, useParams, useRouteError } from 'react-router';
import { ApiError } from '@/services/api';
import { DEFAULT_LOCALE, isLocale, useT } from '@/lib/i18n';
import { I18nProvider } from '@/lib/i18n/provider';
import { paths } from '@/lib/paths';
import { Container } from '@/components/ui/Container';

/** Route-level error boundary. Wraps its own provider because it may render outside the layout. */
export function ErrorPage() {
  const params = useParams();
  const locale = isLocale(params.locale) ? params.locale : DEFAULT_LOCALE;
  return (
    <I18nProvider locale={locale}>
      <ErrorContent />
    </I18nProvider>
  );
}

function ErrorContent() {
  const error = useRouteError();
  const params = useParams();
  const locale = isLocale(params.locale) ? params.locale : DEFAULT_LOCALE;
  const t = useT();
  const notFound =
    (isRouteErrorResponse(error) && error.status === 404) ||
    (error instanceof ApiError && error.status === 404);

  return (
    <Container className="py-24 text-center">
      <p className="text-xs tracking-[0.3em] text-muted uppercase">OROLOGIO</p>
      <h1 className="mt-4 font-display text-4xl text-forest sm:text-5xl">
        {notFound ? t('states', 'notFound') : t('states', 'error')}
      </h1>
      <p className="mt-4 text-muted">
        {notFound ? t('states', 'notFoundText') : t('states', 'errorDetail')}
      </p>
      <Link
        to={paths.home(locale)}
        className="mt-8 inline-block border border-forest px-6 py-3 text-sm text-forest hover:bg-forest hover:text-ivory"
      >
        {t('states', 'backHome')}
      </Link>
    </Container>
  );
}

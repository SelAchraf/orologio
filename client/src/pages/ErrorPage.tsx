import { isRouteErrorResponse, useParams, useRouteError } from 'react-router';
import { ApiError } from '@/services/api';
import { DEFAULT_LOCALE, isLocale, useT } from '@/lib/i18n';
import { I18nProvider } from '@/lib/i18n/provider';
import { paths } from '@/lib/paths';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';
import { SiteImage } from '@/components/ui/SiteImage';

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
    <Container className="py-page text-center">
      {notFound && (
        <SiteImage
          name="empty-tray"
          alt=""
          sizes="288px"
          className="mx-auto mb-10 h-auto w-full max-w-72"
        />
      )}
      <h1 className="font-display text-display-2 text-forest">
        {notFound ? t('states', 'notFound') : t('states', 'error')}
      </h1>
      <p className="mx-auto mt-4 max-w-md text-muted">
        {notFound ? t('states', 'notFoundText') : t('states', 'errorDetail')}
      </p>
      <ButtonLink to={paths.home(locale)} variant="secondary" className="mt-8">
        {t('states', 'backHome')}
      </ButtonLink>
    </Container>
  );
}

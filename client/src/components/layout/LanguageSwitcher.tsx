import { Link, useLocation } from 'react-router';
import { otherLocale, useLocale, useT } from '@/lib/i18n';
import { switchLocalePath } from '@/lib/paths';

export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { locale } = useLocale();
  const t = useT();
  const { pathname, search } = useLocation();
  const target = otherLocale(locale);
  return (
    <Link
      to={switchLocalePath(pathname, search, target)}
      lang={target}
      hrefLang={target}
      aria-label={`${t('nav', 'language')}: ${t('nav', 'switchTo')}`}
      className={`link-draw text-sm font-medium text-forest ${className}`}
    >
      {t('nav', 'switchTo')}
    </Link>
  );
}

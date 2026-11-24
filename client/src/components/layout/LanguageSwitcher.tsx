import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { otherLocale, useLocale, useT } from '@/lib/i18n';
import { switchLocalePath } from '@/lib/paths';

/**
 * Link to the same page in the other language. `compact` (the collapsed admin rail) shows the
 * target's short code ("AR" / "FR") from `lg` up; the accessible name stays the full one.
 * `plain` drops the drawn underline (for button-like uses); `icon` is shown before the label.
 */
export function LanguageSwitcher({
  className = '',
  compact = false,
  plain = false,
  icon,
}: {
  className?: string;
  compact?: boolean;
  plain?: boolean;
  icon?: ReactNode;
}) {
  const { locale } = useLocale();
  const t = useT();
  const { pathname, search } = useLocation();
  const target = otherLocale(locale);
  const label = `${t('nav', 'language')}: ${t('nav', 'switchTo')}`;
  return (
    <Link
      to={switchLocalePath(pathname, search, target)}
      lang={target}
      hrefLang={target}
      aria-label={label}
      title={compact ? label : undefined}
      className={`${plain ? '' : 'link-draw'} text-sm font-medium text-forest ${className}`}
    >
      {icon}
      {compact ? (
        <>
          <span className="lg:hidden">{t('nav', 'switchTo')}</span>
          <span className="hidden tracking-wider lg:inline" dir="ltr">
            {target.toUpperCase()}
          </span>
        </>
      ) : (
        t('nav', 'switchTo')
      )}
    </Link>
  );
}

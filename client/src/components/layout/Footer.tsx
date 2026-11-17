import { Link } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { StoreSettings } from '@/types/catalog';
import { Container } from '../ui/Container';
import { LanguageSwitcher } from './LanguageSwitcher';

const POLICY_KEYS = ['about', 'shipping', 'returns', 'faq', 'privacy', 'terms'] as const;

export function Footer({ settings }: { settings: StoreSettings | null }) {
  const { locale } = useLocale();
  const t = useT();
  const storeName = settings ? pick(settings, 'storeName', locale) : 'OROLOGIO';
  const address = settings ? pick(settings, 'address', locale) : null;
  // The owner's own Maps link when set, otherwise a Maps search for the address in this language.
  const mapsUrl =
    settings?.addressMapsUrl ||
    (address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      : null);
  const socials = [
    { label: 'Instagram', href: settings?.instagramUrl },
    { label: 'Facebook', href: settings?.facebookUrl },
    { label: 'TikTok', href: settings?.tiktokUrl },
  ].filter((s): s is { label: string; href: string } => Boolean(s.href));

  const hasContact = Boolean(settings?.whatsappNumber || settings?.contactEmail || address);

  const linkClass = 'link-draw text-charcoal transition-colors hover:text-forest';

  return (
    <footer className="border-t border-line bg-white">
      <Container className="grid gap-12 py-14 sm:py-16 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-5 lg:col-span-4">
          <p className="font-display text-2xl tracking-[0.2em] text-forest" dir="ltr">
            OROLOGIO
          </p>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t('meta', 'tagline')}</p>
        </div>

        {/* Link columns share the remaining width; a column only exists when it has content. */}
        <div className="grid grid-cols-1 gap-10 min-[420px]:grid-cols-2 md:col-span-7 lg:col-span-8 lg:grid-cols-3">
          {hasContact && (
            <div>
              <h2 className="text-sm font-semibold text-forest">{t('footer', 'contact')}</h2>
              <ul className="mt-5 space-y-3 text-sm">
                {settings?.whatsappNumber && (
                  <li>
                    <a
                      href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClass}
                      dir="ltr"
                    >
                      {t('footer', 'whatsapp')}: {settings.whatsappNumber}
                    </a>
                  </li>
                )}
                {settings?.contactEmail && (
                  <li>
                    <a href={`mailto:${settings.contactEmail}`} className={linkClass} dir="ltr">
                      {settings.contactEmail}
                    </a>
                  </li>
                )}
                {address && mapsUrl && (
                  <li>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${address} — ${t('footer', 'openInMaps')}`}
                      className={`${linkClass} leading-relaxed`}
                    >
                      {address}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}

          <div>
            <h2 className="text-sm font-semibold text-forest">{t('footer', 'policies')}</h2>
            <ul className="mt-5 space-y-3 text-sm">
              {POLICY_KEYS.map((key) => (
                <li key={key}>
                  <Link to={paths.page(locale, key.toUpperCase())} className={linkClass}>
                    {t('footer', key)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {socials.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-forest">{t('footer', 'follow')}</h2>
              <ul className="mt-5 space-y-3 text-sm">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClass}
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
          <p className="text-xs text-muted">
            © {new Date().getFullYear()} {storeName}. {t('footer', 'rights')}
          </p>
          <LanguageSwitcher />
        </Container>
      </div>
    </footer>
  );
}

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
  const socials = [
    { label: 'Instagram', href: settings?.instagramUrl },
    { label: 'Facebook', href: settings?.facebookUrl },
    { label: 'TikTok', href: settings?.tiktokUrl },
  ].filter((s): s is { label: string; href: string } => Boolean(s.href));

  const hasContact = Boolean(
    settings?.whatsappNumber || settings?.contactPhone || settings?.contactEmail || address,
  );

  return (
    <footer className="mt-24 border-t border-line bg-white">
      <Container className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-2xl tracking-[0.2em] text-forest" dir="ltr">
            OROLOGIO
          </p>
          <p className="mt-3 max-w-xs text-sm text-muted">{t('meta', 'tagline')}</p>
        </div>

        {hasContact && (
          <div>
            <h2 className="text-sm font-semibold text-forest">{t('footer', 'contact')}</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {settings?.whatsappNumber && (
                <li>
                  <a
                    href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                    dir="ltr"
                  >
                    {t('footer', 'whatsapp')}: {settings.whatsappNumber}
                  </a>
                </li>
              )}
              {settings?.contactPhone && (
                <li>
                  <a href={`tel:${settings.contactPhone}`} className="hover:underline" dir="ltr">
                    {settings.contactPhone}
                  </a>
                </li>
              )}
              {settings?.contactEmail && (
                <li>
                  <a href={`mailto:${settings.contactEmail}`} className="hover:underline" dir="ltr">
                    {settings.contactEmail}
                  </a>
                </li>
              )}
              {address && <li className="text-muted">{address}</li>}
            </ul>
          </div>
        )}

        <div>
          <h2 className="text-sm font-semibold text-forest">{t('footer', 'policies')}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {POLICY_KEYS.map((key) => (
              <li key={key}>
                <Link to={paths.page(locale, key.toUpperCase())} className="hover:underline">
                  {t('footer', key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          {socials.length > 0 && (
            <>
              <h2 className="text-sm font-semibold text-forest">{t('footer', 'follow')}</h2>
              <ul className="mt-4 space-y-2 text-sm">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-6">
            <LanguageSwitcher />
          </div>
        </div>
      </Container>
      <div className="border-t border-line">
        <Container className="py-5 text-xs text-muted">
          © {new Date().getFullYear()} {storeName}. {t('footer', 'rights')}
        </Container>
      </div>
    </footer>
  );
}

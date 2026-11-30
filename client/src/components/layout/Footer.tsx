import { Link } from 'react-router';
import { Mail, MapPin } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { PageKey, StoreSettings } from '@/types/catalog';
import { Container } from '../ui/Container';
import { Logo } from '../ui/Logo';
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from '../ui/BrandIcons';
import { LanguageSwitcher } from './LanguageSwitcher';

const POLICY_KEYS = ['about', 'shipping', 'returns', 'faq', 'privacy', 'terms'] as const;

/** Settings links are http(s) only; the server refuses other schemes, this also drops older stored values. */
function isHttpUrl(url: string | null | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

export function Footer({
  settings,
  publishedPages,
}: {
  settings: StoreSettings | null;
  /** Only published pages are linked; an unpublished page would show "Page introuvable". */
  publishedPages: PageKey[];
}) {
  const { locale } = useLocale();
  const t = useT();
  const storeName = settings ? pick(settings, 'storeName', locale) : 'OROLOGIO';
  const address = settings ? pick(settings, 'address', locale) : null;
  // The owner's own Maps link when set, otherwise a Maps search for the address in this language.
  const mapsUrl =
    (isHttpUrl(settings?.addressMapsUrl) ? settings?.addressMapsUrl : null) ||
    (address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      : null);
  const socials = [
    { label: 'Instagram', href: settings?.instagramUrl, Icon: InstagramIcon },
    { label: 'Facebook', href: settings?.facebookUrl, Icon: FacebookIcon },
    { label: 'TikTok', href: settings?.tiktokUrl, Icon: TikTokIcon },
  ].filter((s): s is typeof s & { href: string } => isHttpUrl(s.href));

  const policies = POLICY_KEYS.filter((key) =>
    publishedPages.includes(key.toUpperCase() as PageKey),
  );
  const hasContact = Boolean(settings?.whatsappNumber || settings?.contactEmail || address);

  const linkClass = 'link-draw text-charcoal transition-colors hover:text-forest';
  // Contact and social rows: icon at the reading start, underline on the text only (hover/focus).
  const contactClass =
    'group inline-flex items-start gap-2.5 text-charcoal transition-colors hover:text-forest';
  const contactIcon = 'mt-px size-4 shrink-0 text-charcoal';

  return (
    <footer className="border-t border-line bg-white">
      <Container className="grid gap-12 py-14 sm:py-16 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-5 lg:col-span-4">
          <Logo className="h-11" />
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
                      className={contactClass}
                    >
                      <WhatsAppIcon className={contactIcon} />
                      <span className="sr-only">{t('footer', 'whatsapp')}</span>
                      <span className="link-draw" dir="ltr">
                        {settings.whatsappNumber}
                      </span>
                    </a>
                  </li>
                )}
                {settings?.contactEmail && (
                  <li>
                    <a href={`mailto:${settings.contactEmail}`} className={contactClass}>
                      <Mail className={contactIcon} aria-hidden="true" />
                      <span className="sr-only">{t('footer', 'email')}</span>
                      <span className="link-draw break-all" dir="ltr">
                        {settings.contactEmail}
                      </span>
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
                      className={`${contactClass} leading-relaxed`}
                    >
                      <MapPin className="mt-1 size-4 shrink-0 text-charcoal" aria-hidden="true" />
                      <span className="link-draw">{address}</span>
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}

          {policies.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-forest">{t('footer', 'policies')}</h2>
              <ul className="mt-5 space-y-3 text-sm">
                {policies.map((key) => (
                  <li key={key}>
                    <Link to={paths.page(locale, key.toUpperCase())} className={linkClass}>
                      {t('footer', key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {socials.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-forest">{t('footer', 'follow')}</h2>
              <ul className="mt-5 space-y-3 text-sm">
                {socials.map(({ label, href, Icon }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={contactClass}
                    >
                      <Icon className={contactIcon} />
                      <span className="link-draw">{label}</span>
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
            © {new Date().getFullYear()} {storeName}. {t('footer', 'rights')}{' '}
            {t('footer', 'developedBy')}{' '}
            <a
              href="https://www.linkedin.com/in/mohamed-achraf-selougha-79886836a"
              target="_blank"
              rel="noopener noreferrer"
              className="link-draw text-charcoal"
            >
              SMA Tech
            </a>
          </p>
          <LanguageSwitcher />
        </Container>
      </div>
    </footer>
  );
}

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Mail, Phone, Search, X } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import type { FaqItem, StoreSettings } from '@/types/catalog';
import { WhatsAppIcon } from '@/components/ui/BrandIcons';
import { RichContent } from './RichContent';
import { toPlainText } from './content';
import { filterFaq, type LocalizedFaq } from './faqSearch';
import { jsonLd } from '@/lib/seo';

/** Question ids are stable, so each question has a shareable anchor: #q-<id>. */
const anchorOf = (id: string) => `q-${id}`;

function FaqJsonLd({ items }: { items: LocalizedFaq[] }) {
  const json = jsonLd({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: toPlainText(item.answer) },
    })),
  });
  // Escaped JSON only (no "<"), so the script content cannot close the tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

function FaqContact({ settings }: { settings: StoreSettings | null }) {
  const t = useT();
  const links = [
    settings?.whatsappNumber && {
      href: `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`,
      label: t('footer', 'whatsapp'),
      value: settings.whatsappNumber,
      icon: <WhatsAppIcon className="mt-px size-4 shrink-0" />,
      external: true,
    },
    settings?.contactEmail && {
      href: `mailto:${settings.contactEmail}`,
      label: t('footer', 'email'),
      value: settings.contactEmail,
      icon: <Mail className="mt-px size-4 shrink-0" aria-hidden="true" />,
    },
    settings?.contactPhone && {
      href: `tel:${settings.contactPhone.replace(/[^\d+]/g, '')}`,
      label: t('info', 'phone'),
      value: settings.contactPhone,
      icon: <Phone className="mt-px size-4 shrink-0" aria-hidden="true" />,
    },
  ].filter(Boolean) as {
    href: string;
    label: string;
    value: string;
    icon: ReactNode;
    external?: boolean;
  }[];
  if (!links.length) return null;
  return (
    <aside className="mt-14 border-s-2 border-champagne bg-white px-6 py-6 sm:px-8">
      <h2 className="font-display text-2xl text-forest">{t('info', 'faqContactTitle')}</h2>
      <p className="mt-1 text-sm text-muted">{t('info', 'faqContactText')}</p>
      <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <a
              href={l.href}
              {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="group inline-flex min-h-11 items-center gap-2.5 text-charcoal transition-colors hover:text-forest"
            >
              {l.icon}
              <span className="sr-only">{l.label}</span>
              <span className="link-draw break-all" dir="ltr">
                {l.value}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/**
 * Storefront FAQ (D-037): live search in the current language, an accordion where any number of
 * answers can be open (all closed at first), a deep link per question (#q-<id> opens and scrolls
 * to it), the store's contact links, and FAQPage structured data.
 */
export function FaqList({ items, settings }: { items: FaqItem[]; settings: StoreSettings | null }) {
  const { locale } = useLocale();
  const t = useT();
  const reduce = useReducedMotion();
  const searchId = useId();
  const { hash } = useLocation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  const localized = useMemo<LocalizedFaq[]>(
    () =>
      items.map((i) => ({
        id: i.id,
        question: pick(i, 'question', locale),
        answer: pick(i, 'answer', locale),
      })),
    [items, locale],
  );
  const shown = useMemo(() => filterFaq(localized, query), [localized, query]);

  // A #q-<id> link opens that question (and clears a search that would hide it).
  const target = hash.startsWith('#q-') ? hash.slice(3) : null;
  const [seenHash, setSeenHash] = useState<string | null>(null);
  if (hash !== seenHash) {
    setSeenHash(hash);
    if (target && localized.some((i) => i.id === target)) {
      setQuery('');
      setOpen((prev) => new Set(prev).add(target));
    }
  }
  useEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById(anchorOf(target))
        ?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [target, reduce]);

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (!localized.length) {
    return (
      <>
        <p className="mt-10 text-muted">{t('info', 'faqEmpty')}</p>
        <FaqContact settings={settings} />
      </>
    );
  }

  return (
    <section className="mt-10" aria-label={t('info', 'faqSearch')}>
      <FaqJsonLd items={localized} />
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">
          {t('info', 'faqSearch')}
        </label>
        <Search
          className="pointer-events-none absolute inset-s-4 top-1/2 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          placeholder={t('info', 'faqSearch')}
          autoComplete="off"
          className="h-12 w-full border border-line bg-white ps-11 pe-11 text-base text-charcoal placeholder:text-muted focus-visible:border-forest"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('info', 'faqClear')}
            className="absolute inset-e-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center text-muted hover:text-forest"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-muted" aria-live="polite">
        {query ? t('info', 'faqResults', { count: shown.length }) : ''}
      </p>

      {shown.length === 0 ? (
        <div className="mt-6 border border-dashed border-line px-6 py-10 text-center">
          <p className="text-charcoal">{t('info', 'faqNoResults', { query: query.trim() })}</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-3 inline-flex min-h-11 items-center text-sm text-forest underline underline-offset-4"
          >
            {t('info', 'faqClear')}
          </button>
        </div>
      ) : (
        <ul className="mt-4 border-t border-line">
          {shown.map((item) => {
            const isOpen = open.has(item.id);
            const anchor = anchorOf(item.id);
            return (
              <li key={item.id} id={anchor} className="scroll-mt-28 border-b border-line">
                <h3>
                  <button
                    type="button"
                    id={`${anchor}-button`}
                    aria-expanded={isOpen}
                    aria-controls={`${anchor}-answer`}
                    onClick={() => toggle(item.id)}
                    className="group flex w-full items-start justify-between gap-6 py-5 text-start font-display text-xl leading-snug text-forest transition-colors hover:text-forest-deep sm:text-[1.375rem]"
                  >
                    <span>{item.question}</span>
                    {/* Plus that turns into a minus: symmetric, so nothing to mirror in RTL. */}
                    <span className="relative mt-2 size-3.5 shrink-0" aria-hidden="true">
                      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-champagne" />
                      <span
                        className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-champagne transition-transform duration-200 motion-reduce:transition-none ${
                          isOpen ? 'scale-y-0' : 'scale-y-100'
                        }`}
                      />
                    </span>
                  </button>
                </h3>
                <div id={`${anchor}-answer`}>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="answer"
                        className="overflow-hidden"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: reduce ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <RichContent source={item.answer} className="pe-10 pb-6" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <FaqContact settings={settings} />
    </section>
  );
}

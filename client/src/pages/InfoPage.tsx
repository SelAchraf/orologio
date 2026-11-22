import { useMemo } from 'react';
import { Link, useLoaderData, useRouteLoaderData } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { FaqItem, InfoPage as InfoPageData, PageLink } from '@/types/catalog';
import type { DeliveryRate } from '@/types/order';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Container } from '@/components/ui/Container';
import { parseContent, toPlainText } from '@/features/info/content';
import { RichContent } from '@/features/info/RichContent';
import { FaqList } from '@/features/info/FaqList';
import { DeliveryFees, FEES_SECTION_ID } from '@/features/info/DeliveryFees';

export interface InfoPageLoaderData {
  page: InfoPageData;
  /** Published questions, FAQ page only. */
  faq: FaqItem[];
  /** Published pages, for the links at the bottom. */
  pages: PageLink[];
  /** Shipping page only; null when the delivery rates could not be loaded. */
  rates: DeliveryRate[] | null;
}

/** Long pages (3 or more sections) get a "Sur cette page" list. */
const TOC_MIN = 3;

function Toc({
  entries,
  className,
}: {
  entries: { id: string; text: string }[];
  className: string;
}) {
  const t = useT();
  return (
    <nav aria-label={t('info', 'onThisPage')} className={className}>
      <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
        {t('info', 'onThisPage')}
      </p>
      <ol className="mt-4 space-y-2.5 border-s border-line text-sm">
        {entries.map((e) => (
          <li key={e.id}>
            <a
              href={`#${e.id}`}
              className="-ms-px block border-s border-transparent ps-4 leading-snug text-charcoal transition-colors hover:border-champagne hover:text-forest"
            >
              {e.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function InfoPage() {
  const { page, faq, pages, rates } = useLoaderData() as InfoPageLoaderData;
  const layout = useRouteLoaderData('layout') as LayoutData | undefined;
  const { locale } = useLocale();
  const t = useT();
  const title = pick(page, 'title', locale);
  const content = pick(page, 'content', locale);
  const blocks = useMemo(() => parseContent(content), [content]);
  const plain = useMemo(() => toPlainText(content), [content]);
  usePageMeta(title, plain.slice(0, 160) || undefined);

  const toc = [
    ...blocks.flatMap((b) => (b.type === 'h2' ? [{ id: b.id, text: b.text }] : [])),
    ...(page.key === 'SHIPPING' ? [{ id: FEES_SECTION_ID, text: t('info', 'feesTitle') }] : []),
  ];
  const showToc = toc.length >= TOC_MIN;
  const updated = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : 'fr-DZ', {
    dateStyle: 'long',
    numberingSystem: 'latn',
  }).format(new Date(page.updatedAt));
  const others = pages.filter((p) => p.key !== page.key);

  const article = (
    <article className={showToc ? 'min-w-0' : 'mx-auto max-w-[68ch]'}>
      <header>
        <h1 className="font-display text-display-2 text-forest">{title}</h1>
        <p className="mt-3 text-sm text-muted">
          <time dateTime={page.updatedAt}>{t('info', 'updatedOn', { date: updated })}</time>
        </p>
      </header>
      {showToc && <Toc entries={toc} className="mt-8 border border-line bg-white p-5 lg:hidden" />}

      <div className="mt-10 border-t border-line pt-10">
        {page.key === 'FAQ' ? (
          content && <RichContent blocks={blocks} className="text-lg text-muted" />
        ) : (
          <RichContent blocks={blocks} />
        )}
        {page.key === 'FAQ' && <FaqList items={faq} settings={layout?.settings ?? null} />}
        {page.key === 'SHIPPING' && <DeliveryFees rates={rates} />}
      </div>

      {others.length > 0 && (
        <nav aria-label={t('info', 'otherPages')} className="mt-20 border-t border-line pt-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            {t('info', 'otherPages')}
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-1 text-sm">
            {others.map((p) => (
              <li key={p.key}>
                <Link
                  to={paths.page(locale, p.key)}
                  className="inline-flex min-h-11 items-center text-charcoal transition-colors hover:text-forest"
                >
                  <span className="link-draw">{pick(p, 'title', locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </article>
  );

  return (
    <Container className="pt-page">
      {showToc ? (
        <div className="mx-auto max-w-5xl lg:grid lg:grid-cols-[minmax(0,68ch)_15rem] lg:justify-between lg:gap-16">
          {article}
          <aside className="hidden lg:block">
            <Toc entries={toc} className="sticky top-28 pt-2" />
          </aside>
        </div>
      ) : (
        article
      )}
    </Container>
  );
}

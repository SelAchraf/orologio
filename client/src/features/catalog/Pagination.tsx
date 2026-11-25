import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { formatNumber } from '@/lib/format';
import type { PageMeta } from '@/types/catalog';
import { getPageItems, type PageItem } from './pagination';

const cell =
  'inline-flex min-h-11 min-w-11 items-center justify-center border text-sm transition-colors duration-200';
const idle = `${cell} border-line bg-white text-forest hover:border-forest`;
const current = `${cell} border-forest bg-forest font-medium text-white`;
const disabled = `${cell} border-line bg-white text-forest opacity-40`;
const step = 'gap-1.5 px-3 sm:px-4';

/**
 * Numbered, windowed pagination (D-044). Links set `?page=N` on the current search params, so
 * filters and sort are kept and the route loader refetches.
 */
export function Pagination({ meta }: { meta: PageMeta }) {
  const t = useT();
  const { locale } = useLocale();
  const [params] = useSearchParams();
  const navRef = useRef<HTMLElement>(null);
  const scrollPending = useRef(false);

  // Scroll to the top of the list once the new page has loaded (not on back/forward, where
  // ScrollRestoration puts the user back where they were).
  useEffect(() => {
    if (!scrollPending.current) return;
    scrollPending.current = false;
    scrollToList(navRef.current);
  }, [meta.page]);

  if (meta.totalPages <= 1) return null;

  const { page, totalPages, total, pageSize } = meta;
  const href = (n: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(n));
    return `?${next.toString()}`;
  };
  const onLink = () => {
    scrollPending.current = true;
  };
  const num = (n: number) => formatNumber(n, locale);
  const first = Math.min((page - 1) * pageSize + 1, total);
  const last = Math.min(page * pageSize, total);

  const renderItems = (items: PageItem[]) =>
    items.map((item, i) =>
      item === 'ellipsis' ? (
        <li key={`e${i}`} aria-hidden="true" className="inline-flex min-h-11 w-6 justify-center">
          <span className="self-center text-sm text-muted">…</span>
        </li>
      ) : (
        <li key={item}>
          {item === page ? (
            <span aria-current="page" className={`${current} px-2`}>
              <span className="sr-only">{t('catalog', 'pageLabel', { page: num(item) })}</span>
              <span aria-hidden="true">{num(item)}</span>
            </span>
          ) : (
            <Link
              to={href(item)}
              preventScrollReset
              onClick={onLink}
              aria-label={t('catalog', 'pageLabel', { page: num(item) })}
              className={`${idle} px-2`}
            >
              {num(item)}
            </Link>
          )}
        </li>
      ),
    );

  const prevContent = (
    <>
      <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t('catalog', 'previous')}</span>
    </>
  );
  const nextContent = (
    <>
      <span className="sr-only sm:not-sr-only">{t('catalog', 'next')}</span>
      <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
    </>
  );

  return (
    <nav
      ref={navRef}
      aria-label={t('catalog', 'pagination')}
      className="mt-16 flex flex-col items-center gap-4 border-t border-line pt-8 lg:flex-row lg:justify-between"
    >
      <p className="order-2 text-sm text-muted lg:order-1" aria-live="polite">
        {t('catalog', 'showing', { from: num(first), to: num(last), total: num(total) })}
      </p>

      <div className="order-1 flex items-center gap-0.5 sm:gap-2 lg:order-2">
        {page > 1 ? (
          <Link
            to={href(page - 1)}
            rel="prev"
            preventScrollReset
            onClick={onLink}
            className={`${idle} ${step}`}
          >
            {prevContent}
          </Link>
        ) : (
          <span role="link" aria-disabled="true" className={`${disabled} ${step}`}>
            {prevContent}
          </span>
        )}

        {/* Phones show one page fewer on each side so the bar fits a 360 px screen. */}
        <ol className="flex items-center gap-0.5 sm:hidden">
          {renderItems(getPageItems(page, totalPages, 0))}
        </ol>
        <ol className="hidden items-center gap-2 sm:flex">
          {renderItems(getPageItems(page, totalPages, 1))}
        </ol>

        {page < totalPages ? (
          <Link
            to={href(page + 1)}
            rel="next"
            preventScrollReset
            onClick={onLink}
            className={`${idle} ${step}`}
          >
            {nextContent}
          </Link>
        ) : (
          <span role="link" aria-disabled="true" className={`${disabled} ${step}`}>
            {nextContent}
          </span>
        )}
      </div>
    </nav>
  );
}

/** Brings the list (the pagination's parent) to the top of the viewport, below a sticky header. */
function scrollToList(nav: HTMLElement | null) {
  const list = nav?.parentElement;
  if (!list) return;
  const header = Array.from(document.querySelectorAll('header')).find((el) => {
    const style = getComputedStyle(el);
    return (
      (style.position === 'sticky' || style.position === 'fixed') &&
      el.getBoundingClientRect().width > window.innerWidth / 2
    );
  });
  const offset = (header?.offsetHeight ?? 0) + 16;
  const top = Math.max(0, list.getBoundingClientRect().top + window.scrollY - offset);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}

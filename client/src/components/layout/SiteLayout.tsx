import { useEffect } from 'react';
import { useAnimate } from 'framer-motion';
import { Outlet, useLoaderData, useLocation, useNavigation } from 'react-router';
import { useT } from '@/lib/i18n';
import type { Category, PageLink, StoreSettings } from '@/types/catalog';
import { Header } from './Header';
import { Footer } from './Footer';

export interface LayoutData {
  categories: Category[];
  settings: StoreSettings | null;
  /** Published information pages; only these get a footer link. */
  pages: PageLink[];
}

export function SiteLayout() {
  const { settings, pages } = useLoaderData() as LayoutData;
  const navigation = useNavigation();
  const t = useT();
  const busy = navigation.state === 'loading';

  // Page entrance: a short fade whenever the path changes. Opacity only, so nothing shifts,
  // and the page is not remounted, so component state is untouched.
  const { pathname } = useLocation();
  const [mainRef, animate] = useAnimate<HTMLElement>();
  useEffect(() => {
    const controls = animate(
      mainRef.current,
      { opacity: [0, 1] },
      { duration: 0.35, ease: 'easeOut' },
    );
    return () => controls.stop();
  }, [pathname, animate, mainRef]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:inset-s-4 focus:top-4 focus:z-50 focus:bg-forest focus:px-4 focus:py-2 focus:text-ivory"
      >
        {t('nav', 'skipToContent')}
      </a>
      <Header publishedPages={pages.map((p) => p.key)} />
      <div
        className={`h-0.5 bg-champagne transition-opacity ${busy ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden="true"
      />
      {/* Bottom space before the footer; a page that ends on a full-bleed band opts out with data-flush-end. */}
      <main
        ref={mainRef}
        id="main"
        className="flex-1 pb-16 has-[>[data-flush-end]:last-child]:pb-0 sm:pb-24"
        aria-busy={busy}
      >
        <Outlet />
      </main>
      <Footer settings={settings} publishedPages={pages.map((p) => p.key)} />
    </div>
  );
}

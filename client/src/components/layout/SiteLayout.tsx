import { Outlet, useLoaderData, useNavigation } from 'react-router';
import { useT } from '@/lib/i18n';
import type { Category, StoreSettings } from '@/types/catalog';
import { Header } from './Header';
import { Footer } from './Footer';

export interface LayoutData {
  categories: Category[];
  settings: StoreSettings | null;
}

export function SiteLayout() {
  const { categories, settings } = useLoaderData() as LayoutData;
  const navigation = useNavigation();
  const t = useT();
  const busy = navigation.state === 'loading';

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:bg-forest focus:px-4 focus:py-2 focus:text-ivory"
      >
        {t('nav', 'skipToContent')}
      </a>
      <Header categories={categories} />
      <div
        className={`h-0.5 bg-champagne transition-opacity ${busy ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden="true"
      />
      <main id="main" className="flex-1" aria-busy={busy}>
        <Outlet />
      </main>
      <Footer settings={settings} />
    </div>
  );
}

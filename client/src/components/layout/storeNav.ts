import type { Locale } from '@/lib/i18n/locale';
import { paths } from '@/lib/paths';
import { attributeFiltersFromSearchParams } from '@/features/catalog/query';

/** Values of the `gender` attribute (docs/catalog/attributes.md, D-027), in menu order. */
export const GENDER_SLUGS = ['men', 'women', 'unisex', 'kids'] as const;

/** Storefront menu entry (D-036), shared by the header bar and the mobile drawer. */
export interface NavItem {
  label: string;
  /** Link target. An item with `children` has none: it is a disclosure button, never a link. */
  to?: string;
  /**
   * `aria-current`: 'page' on the page the link opens, 'true' on another page of its section
   * (Boutique on a category or product page). Unset otherwise.
   */
  current?: 'page' | 'true';
  children?: NavItem[];
}

type NavKey =
  | 'home'
  | 'shop'
  | 'gender'
  | 'genderMen'
  | 'genderWomen'
  | 'genderUnisex'
  | 'genderKids'
  | 'about';

const GENDER_LABELS: Record<(typeof GENDER_SLUGS)[number], NavKey> = {
  men: 'genderMen',
  women: 'genderWomen',
  unisex: 'genderUnisex',
  kids: 'genderKids',
};

/**
 * Accueil · Boutique · Genre ▾ · À propos, with the current page marked from the URL.
 * - Accueil: the home page only.
 * - Boutique: the shop (any query), its category pages and product pages.
 * - Genre: never marked itself. On the shop page, the entry matching a single `?gender=` value
 *   is the current page; several values, none, or another page mark nothing.
 * - À propos: its page. Left out while the ABOUT page is not published, so the menu never
 *   leads to "Page introuvable".
 */
export function buildStoreNav(
  locale: Locale,
  label: (key: NavKey) => string,
  pathname: string,
  search: string,
  aboutPublished: boolean,
): NavItem[] {
  const path = pathname.replace(/\/+$/, '') || '/';
  const shop = paths.shop(locale);
  const about = paths.page(locale, 'ABOUT');

  let shopCurrent: NavItem['current'];
  if (path === shop) shopCurrent = 'page';
  else if (path.startsWith(`${shop}/`) || path.startsWith(`/${locale}/product/`)) {
    shopCurrent = 'true';
  }

  const genders =
    path === shop
      ? attributeFiltersFromSearchParams(new URLSearchParams(search)).gender
      : undefined;
  const selectedGender = genders?.length === 1 ? genders[0] : undefined;

  const items: NavItem[] = [
    {
      label: label('home'),
      to: paths.home(locale),
      current: path === paths.home(locale) ? 'page' : undefined,
    },
    { label: label('shop'), to: shop, current: shopCurrent },
    {
      label: label('gender'),
      children: GENDER_SLUGS.map((slug) => ({
        label: label(GENDER_LABELS[slug]),
        to: `${shop}?gender=${slug}`,
        current: slug === selectedGender ? 'page' : undefined,
      })),
    },
  ];
  if (aboutPublished) {
    items.push({
      label: label('about'),
      to: about,
      // Page keys are upper case in links; compare loosely so /pages/about still marks it.
      current: path.toLowerCase() === about.toLowerCase() ? 'page' : undefined,
    });
  }
  return items;
}

import { describe, expect, it } from 'vitest';
import { buildStoreNav } from './storeNav';

const label = (key: string) => key;
const nav = (pathname: string, search = '', locale: 'fr' | 'ar' = 'fr', aboutPublished = true) =>
  buildStoreNav(locale, label, pathname, search, aboutPublished);
const current = (pathname: string, search = '') =>
  Object.fromEntries(nav(pathname, search).map((i) => [i.label, i.current]));
const selectedGender = (pathname: string, search: string) =>
  nav(pathname, search)[2]!
    .children!.filter((c) => c.current)
    .map((c) => c.label);

describe('buildStoreNav', () => {
  it('lists Accueil, Boutique, Genre (four genders) and À propos with their links', () => {
    for (const locale of ['fr', 'ar'] as const) {
      const items = nav(`/${locale}`, '', locale);
      expect(items.map((i) => i.to)).toEqual([
        `/${locale}`,
        `/${locale}/shop`,
        undefined,
        `/${locale}/pages/ABOUT`,
      ]);
      expect(items[2]!.children!.map((c) => c.to)).toEqual([
        `/${locale}/shop?gender=men`,
        `/${locale}/shop?gender=women`,
        `/${locale}/shop?gender=unisex`,
        `/${locale}/shop?gender=kids`,
      ]);
    }
  });

  it('marks Accueil on the home page only', () => {
    expect(current('/fr').home).toBe('page');
    expect(current('/fr/').home).toBe('page');
    expect(current('/fr/shop').home).toBeUndefined();
  });

  it('marks Boutique on the shop, its categories and product pages, never Genre', () => {
    expect(current('/fr/shop').shop).toBe('page');
    expect(current('/fr/shop', '?gender=women&sort=newest').shop).toBe('page');
    expect(current('/fr/shop/montres-sport').shop).toBe('true');
    expect(current('/fr/product/chrono-1').shop).toBe('true');
    expect(current('/fr/cart').shop).toBeUndefined();
    expect(current('/fr/shopping').shop).toBeUndefined();
    for (const path of ['/fr/shop', '/fr/shop/montres-sport', '/fr/product/x']) {
      expect(current(path, '?gender=men').gender).toBeUndefined();
    }
  });

  it('leaves out À propos while the ABOUT page is not published', () => {
    expect(nav('/fr', '', 'fr', false).map((i) => i.label)).toEqual(['home', 'shop', 'gender']);
    expect(nav('/ar', '', 'ar', true).map((i) => i.label)).toEqual([
      'home',
      'shop',
      'gender',
      'about',
    ]);
  });

  it('marks À propos on its page, whatever the key case', () => {
    expect(current('/fr/pages/ABOUT').about).toBe('page');
    expect(current('/fr/pages/about').about).toBe('page');
    expect(current('/fr/pages/FAQ').about).toBeUndefined();
  });

  it('selects the gender link for a single ?gender= value on the shop page only', () => {
    expect(selectedGender('/fr/shop', '?gender=women')).toEqual(['genderWomen']);
    expect(selectedGender('/fr/shop', '?gender=KIDS&page=2')).toEqual(['genderKids']);
    expect(selectedGender('/fr/shop', '?gender=men,women')).toEqual([]);
    expect(selectedGender('/fr/shop', '?gender=men&gender=women')).toEqual([]);
    expect(selectedGender('/fr/shop', '')).toEqual([]);
    expect(selectedGender('/fr/shop/montres-sport', '?gender=women')).toEqual([]);
  });
});

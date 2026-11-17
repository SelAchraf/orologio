import { useState } from 'react';
import { Menu, ShoppingBag } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import { useCart } from '@/features/cart/useCart';
import type { Category } from '@/types/catalog';
import { Container } from '../ui/Container';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MobileNav, type NavItem } from './MobileNav';

export function Header({ categories }: { categories: Category[] }) {
  const { locale } = useLocale();
  const t = useT();
  const [open, setOpen] = useState(false);
  const { count } = useCart();

  const items: NavItem[] = [
    { to: paths.home(locale), label: t('nav', 'home'), end: true },
    { to: paths.shop(locale), label: t('nav', 'shop'), end: true },
    ...categories
      .slice(0, 6)
      .map((c) => ({ to: paths.category(locale, c.slug), label: pick(c, 'name', locale) })),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ivory">
      <Container className="flex h-16 items-center justify-between gap-6 sm:h-20">
        <Link
          to={paths.home(locale)}
          className="font-display text-2xl tracking-[0.2em] text-forest transition-opacity hover:opacity-80 sm:text-3xl"
          aria-label={t('meta', 'siteName')}
          dir="ltr"
        >
          OROLOGIO
        </Link>

        <nav className="hidden items-center gap-9 lg:flex" aria-label={t('nav', 'menu')}>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `link-draw py-1 text-sm tracking-wide transition-colors hover:text-forest ${isActive ? 'text-forest' : 'text-charcoal'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          <LanguageSwitcher className="hidden lg:inline" />
          <Link
            to={paths.cart(locale)}
            className="relative p-2.5 text-forest transition-colors hover:text-forest-deep"
            aria-label={`${t('cart', 'openCart')} (${t(
              'cart',
              count === 1 ? 'itemsCount' : 'itemsCountPlural',
              { count },
            )})`}
          >
            <ShoppingBag className="size-6" aria-hidden="true" />
            {count > 0 && (
              <span
                className="absolute inset-e-0 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-champagne px-1 text-[11px] font-semibold text-forest tabular-nums ring-2 ring-ivory"
                aria-hidden="true"
              >
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Link>
          <button
            type="button"
            className="-me-2.5 p-2.5 text-forest lg:hidden"
            aria-label={t('nav', 'openMenu')}
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu className="size-6" aria-hidden="true" />
          </button>
        </div>
      </Container>
      <MobileNav open={open} onClose={() => setOpen(false)} items={items} />
    </header>
  );
}

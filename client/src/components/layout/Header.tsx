import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Category } from '@/types/catalog';
import { Container } from '../ui/Container';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MobileNav, type NavItem } from './MobileNav';

export function Header({ categories }: { categories: Category[] }) {
  const { locale } = useLocale();
  const t = useT();
  const [open, setOpen] = useState(false);

  const items: NavItem[] = [
    { to: paths.home(locale), label: t('nav', 'home'), end: true },
    { to: paths.shop(locale), label: t('nav', 'shop'), end: true },
    ...categories
      .slice(0, 6)
      .map((c) => ({ to: paths.category(locale, c.slug), label: pick(c, 'name', locale) })),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ivory/95 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between gap-6 sm:h-20">
        <Link
          to={paths.home(locale)}
          className="font-display text-2xl tracking-[0.2em] text-forest sm:text-3xl"
          aria-label={t('meta', 'siteName')}
        >
          OROLOGIO
        </Link>

        <nav className="hidden items-center gap-8 lg:flex" aria-label={t('nav', 'menu')}>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `text-sm tracking-wide underline-offset-8 hover:underline ${isActive ? 'text-forest underline' : 'text-charcoal'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <LanguageSwitcher className="hidden lg:inline" />
          <button
            type="button"
            className="p-2 text-forest lg:hidden"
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

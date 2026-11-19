import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useRouteLoaderData } from 'react-router';
import { LogOut, Menu, X } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths, paths } from '@/lib/paths';
import { adminLogout } from '@/services/admin';
import type { AdminUser } from '@/types/admin';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';

export interface AdminLayoutData {
  user: AdminUser;
}

/** Admin shell: sidebar navigation on desktop, collapsible menu on mobile. Separate from the storefront layout. */
export function AdminLayout() {
  const { user } = useRouteLoaderData('admin') as AdminLayoutData;
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const items = [
    { to: adminPaths.dashboard(locale), label: t('admin', 'navDashboard'), end: true },
    { to: adminPaths.boutique(locale), label: t('admin', 'navBoutique') },
    { to: adminPaths.orders(locale), label: t('admin', 'navOrders'), end: true },
    { to: adminPaths.products(locale), label: t('admin', 'navProducts') },
    { to: adminPaths.categories(locale), label: t('admin', 'navCategories') },
    { to: adminPaths.brands(locale), label: t('admin', 'navBrands') },
    { to: adminPaths.attributes(locale), label: t('admin', 'navAttributes') },
    { to: adminPaths.inventory(locale), label: t('admin', 'navInventory') },
    { to: adminPaths.delivery(locale), label: t('admin', 'navDelivery') },
    { to: adminPaths.settings(locale), label: t('admin', 'navSettings') },
    { to: adminPaths.pages(locale), label: t('admin', 'navPages') },
  ];

  async function logout() {
    try {
      await adminLogout();
    } finally {
      navigate(adminPaths.login(locale), { replace: true });
    }
  }

  const nav = (
    <nav aria-label={t('admin', 'title')} className="flex flex-col gap-1">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex min-h-10 items-center border-s-2 px-3 text-sm transition-colors duration-200 ${isActive ? 'border-champagne bg-forest text-ivory' : 'border-transparent text-charcoal hover:border-line hover:bg-ivory'}`
          }
        >
          {item.label}
        </NavLink>
      ))}
      <Link
        to={paths.home(locale)}
        className="mt-4 self-start px-3 py-2 text-sm text-muted transition-colors hover:text-forest"
      >
        {t('admin', 'navStorefront')}
      </Link>
    </nav>
  );

  return (
    <div className="admin-shell flex min-h-dvh flex-col bg-ivory lg:flex-row">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-e lg:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 lg:block lg:px-6 lg:py-6">
          <div>
            <p className="font-display text-xl tracking-[0.2em] text-forest" dir="ltr">
              OROLOGIO
            </p>
            <p className="text-sm text-muted">{t('admin', 'title')}</p>
          </div>
          <button
            type="button"
            className="-me-2.5 p-2.5 text-forest lg:hidden"
            aria-expanded={open}
            aria-controls="admin-nav"
            aria-label={t('admin', 'openMenu')}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <X className="size-6" aria-hidden="true" />
            ) : (
              <Menu className="size-6" aria-hidden="true" />
            )}
          </button>
        </div>
        <div id="admin-nav" className={`px-3 pb-4 lg:block lg:px-3 ${open ? 'block' : 'hidden'}`}>
          {nav}
          <div className="mt-6 border-t border-line pt-4 text-sm">
            <p className="text-xs text-muted">{t('admin', 'signedInAs')}</p>
            <p className="truncate font-medium">{user.fullName}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <LanguageSwitcher />
              <button
                type="button"
                onClick={logout}
                className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted transition-colors hover:text-danger"
              >
                <LogOut className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                {t('admin', 'logout')}
              </button>
            </div>
          </div>
        </div>
      </aside>
      <main id="main" className="flex min-w-0 flex-1 flex-col px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <Outlet />
      </main>
    </div>
  );
}

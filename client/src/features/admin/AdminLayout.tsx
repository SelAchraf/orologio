import { Logo } from '@/components/ui/Logo';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useRouteLoaderData } from 'react-router';
import {
  BadgeCheck,
  ChevronRight,
  Boxes,
  ChevronsLeft,
  FileText,
  FolderTree,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanBarcode,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Truck,
  Users,
  Watch,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths, paths } from '@/lib/paths';
import { adminLogout } from '@/services/admin';
import type { AdminUser, StaffRole } from '@/types/admin';
import { ADMIN_ONLY, ALL_STAFF, navForRole } from './access';
import { initials } from './initials';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';

export interface AdminLayoutData {
  user: AdminUser;
  /** Website orders waiting for confirmation; null when the count could not be read. */
  pendingOrders: number | null;
}

/** Per-browser choice of the desktop sidebar width ('collapsed' or 'expanded'). */
const SIDEBAR_KEY = 'orologio.admin.sidebar';

function readCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

function saveCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_KEY, collapsed ? 'collapsed' : 'expanded');
  } catch {
    // Storage blocked (private mode, policy): the choice simply lasts for this page view.
  }
}

/**
 * Square header button (sidebar toggle, phone menu): a hairline frame that turns forest on hover
 * and presses in on click, like the image-field buttons.
 */
const headerButton =
  'relative shrink-0 items-center justify-center border border-line bg-white text-forest transition-[border-color,background-color,scale] duration-150 ease-out hover:border-forest hover:bg-ivory active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100';

/** Inset ring: the nav scrolls, so a ring drawn outside a link would be clipped at its edges. */
const insetRing = 'focus-visible:outline-offset-[-3px]';

/**
 * Language and sign-out under the account card, at the two ends of the row. The outer padding
 * matches the card's (`px-3` inside a 1 px border), so the icon lines up with the avatar and the
 * last letter with the chevron; the inner padding is smaller so both fit in the 16 rem sidebar.
 */
const footerAction =
  'inline-flex min-h-10 items-center justify-center gap-1.5 text-sm whitespace-nowrap transition-[background-color,color,scale] duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-offset-[-3px]';

/**
 * Admin shell, separate from the storefront layout. Phones: a menu button opens the nav with the
 * account block below it. Desktop: a full-height sidebar (header, scrolling nav, account block
 * pinned at the bottom) that collapses to an icon rail; the choice is remembered per browser.
 */
export function AdminLayout() {
  const { user, pendingOrders } = useRouteLoaderData('admin') as AdminLayoutData;
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  // Read before the first paint, so the sidebar never flashes at the wrong width.
  const [collapsed, setCollapsed] = useState(readCollapsed);

  const allItems: {
    to: string;
    label: string;
    icon: LucideIcon;
    roles: readonly StaffRole[];
    end?: boolean;
    badge?: number;
  }[] = [
    {
      to: adminPaths.dashboard(locale),
      label: t('admin', 'navDashboard'),
      icon: LayoutDashboard,
      roles: ADMIN_ONLY,
      end: true,
    },
    {
      to: adminPaths.boutique(locale),
      label: t('admin', 'navBoutique'),
      icon: ScanBarcode,
      roles: ALL_STAFF,
    },
    {
      to: adminPaths.orders(locale),
      label: t('admin', 'navOrders'),
      icon: ShoppingBag,
      roles: ALL_STAFF,
      end: true,
      badge: pendingOrders ?? 0,
    },
    {
      to: adminPaths.products(locale),
      label: t('admin', 'navProducts'),
      icon: Watch,
      roles: ADMIN_ONLY,
    },
    {
      to: adminPaths.categories(locale),
      label: t('admin', 'navCategories'),
      icon: FolderTree,
      roles: ADMIN_ONLY,
    },
    {
      to: adminPaths.brands(locale),
      label: t('admin', 'navBrands'),
      icon: BadgeCheck,
      roles: ADMIN_ONLY,
    },
    {
      to: adminPaths.attributes(locale),
      label: t('admin', 'navAttributes'),
      icon: SlidersHorizontal,
      roles: ADMIN_ONLY,
    },
    {
      to: adminPaths.inventory(locale),
      label: t('admin', 'navInventory'),
      icon: Boxes,
      roles: ADMIN_ONLY,
    },
    {
      to: adminPaths.delivery(locale),
      label: t('admin', 'navDelivery'),
      icon: Truck,
      roles: ADMIN_ONLY,
    },
    {
      to: adminPaths.settings(locale),
      label: t('admin', 'navSettings'),
      icon: Settings,
      roles: ADMIN_ONLY,
    },
    {
      to: adminPaths.pages(locale),
      label: t('admin', 'navPages'),
      icon: FileText,
      roles: ADMIN_ONLY,
    },
    { to: adminPaths.users(locale), label: t('admin', 'navUsers'), icon: Users, roles: ADMIN_ONLY },
  ];
  // A seller sees only the boutique sale and orders (D-040); the server enforces the same rule.
  const items = navForRole(allItems, user.role);

  // Phones: Escape closes the open menu and puts focus back on its button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    saveCollapsed(next);
  }

  async function logout() {
    try {
      await adminLogout();
    } finally {
      navigate(adminPaths.login(locale), { replace: true });
    }
  }

  // The visible name and role are part of the accessible name, with what the card opens.
  const accountLabel = t('admin', 'accountLabel', {
    name: user.fullName,
    role: t('adminUsers', `role_${user.role}`),
  });

  // Collapsed only applies from `lg`; phones always show labels in the opened menu.
  const rail = collapsed;
  /** Accessible name and tooltip for an icon-only control in the rail. */
  const railName = (label: string) => (rail ? { 'aria-label': label, title: label } : {});
  const labelClass = rail ? 'lg:sr-only' : '';

  const nav = (
    <nav aria-label={t('admin', 'title')} className="flex flex-col gap-1">
      {items.map(({ to, label, icon: Icon, end, badge }) => {
        const badgeLabel = badge ? t('admin', 'pendingBadge', { count: badge }) : '';
        const name = badge ? `${label} · ${badgeLabel}` : label;
        return (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setOpen(false)}
            {...railName(name)}
            className={({ isActive }) =>
              `flex min-h-10 items-center gap-3 border-s-2 px-3 text-sm whitespace-nowrap transition-colors duration-200 ${insetRing} ${rail ? 'lg:justify-center lg:px-0' : ''} ${
                isActive
                  ? 'border-champagne bg-forest text-ivory focus-visible:outline-champagne'
                  : 'border-transparent text-charcoal hover:border-line hover:bg-ivory'
              }`
            }
          >
            <span className="relative flex">
              <Icon className="size-4.5 shrink-0" aria-hidden="true" />
              {badge ? (
                <span
                  aria-hidden="true"
                  className={`absolute -end-1 -top-1 hidden size-2 rounded-full bg-champagne ring-2 ring-white ${rail ? 'lg:block' : ''}`}
                />
              ) : null}
            </span>
            <span className={labelClass}>{label}</span>
            {badge ? (
              <span
                title={badgeLabel}
                className={`ms-auto inline-flex min-w-6 items-center justify-center rounded-full bg-champagne px-1.5 text-xs leading-5 font-semibold text-forest tabular-nums ${rail ? 'lg:hidden' : ''}`}
              >
                <span aria-hidden="true">{badge > 99 ? '99+' : badge}</span>
                <span className="sr-only">{badgeLabel}</span>
              </span>
            ) : null}
          </NavLink>
        );
      })}
      <Link
        to={paths.home(locale)}
        {...railName(t('admin', 'navStorefront'))}
        className={`mt-4 flex min-h-10 items-center gap-3 border-s-2 border-transparent px-3 text-sm whitespace-nowrap text-muted transition-colors hover:text-forest ${insetRing} ${rail ? 'lg:justify-center lg:px-0' : 'self-start'}`}
      >
        <Store className="size-4.5 shrink-0" aria-hidden="true" />
        <span className={labelClass}>{t('admin', 'navStorefront')}</span>
      </Link>
    </nav>
  );

  const toggleLabel = t('admin', collapsed ? 'expandSidebar' : 'collapseSidebar');
  const iconMotion =
    'transition-[opacity,rotate,translate] duration-200 ease-out motion-reduce:transition-none';

  return (
    <div className="admin-shell flex min-h-dvh flex-col bg-ivory lg:flex-row">
      <aside
        id="admin-sidebar"
        className={`border-b border-line bg-white transition-[width] duration-200 ease-out motion-reduce:transition-none lg:sticky lg:top-0 lg:flex lg:h-dvh lg:shrink-0 lg:flex-col lg:overflow-hidden lg:border-e lg:border-b-0 ${
          rail ? 'lg:w-18' : 'lg:w-64'
        }`}
      >
        <div
          className={`flex shrink-0 items-center justify-between px-4 py-4 ${
            rail
              ? 'lg:flex-col lg:justify-start lg:gap-3 lg:px-0 lg:py-5'
              : 'lg:items-start lg:gap-2 lg:py-6 lg:ps-6 lg:pe-3'
          }`}
        >
          <div className={`min-w-0 ${rail ? 'lg:hidden' : ''}`}>
            <Logo className="h-8" />
            <p className="mt-1.5 text-sm whitespace-nowrap text-muted">{t('admin', 'title')}</p>
          </div>
          {/* Short mark in the collapsed rail. */}
          <Logo mark className={`hidden h-8 ${rail ? 'lg:block' : ''}`} />
          {/* Phones: the two icons cross-fade and turn into each other. */}
          <button
            ref={menuButton}
            type="button"
            className={`${headerButton} inline-flex size-11 lg:hidden`}
            aria-expanded={open}
            aria-controls="admin-nav"
            aria-label={t('admin', open ? 'closeMenu' : 'openMenu')}
            onClick={() => setOpen((v) => !v)}
          >
            <Menu
              className={`absolute size-5 ${iconMotion} ${open ? '-rotate-90 opacity-0' : 'opacity-100'}`}
              aria-hidden="true"
            />
            <X
              className={`absolute size-5 ${iconMotion} ${open ? 'opacity-100' : 'rotate-90 opacity-0'}`}
              aria-hidden="true"
            />
            {/* Orders waiting for confirmation, visible while the menu is closed. */}
            {!open && pendingOrders ? (
              <span
                aria-hidden="true"
                className="absolute end-1.5 top-1.5 size-2 rounded-full bg-champagne ring-2 ring-white"
              />
            ) : null}
          </button>
          {/* Desktop: one chevron that turns with the sidebar and leans the way it will move. */}
          <button
            type="button"
            className={`${headerButton} group hidden size-10 lg:inline-flex`}
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar"
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={toggleCollapsed}
          >
            <span className="flex rtl:-scale-x-100">
              <ChevronsLeft
                className={`size-5 ${iconMotion} ${
                  collapsed
                    ? 'rotate-180 group-hover:translate-x-0.5'
                    : 'group-hover:-translate-x-0.5'
                }`}
                aria-hidden="true"
              />
            </span>
          </button>
        </div>

        <div
          id="admin-nav"
          className={`px-3 pb-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:p-0 ${open ? 'block' : 'hidden'}`}
        >
          {/* The only part that scrolls on desktop; header and account block stay in place. */}
          <div
            className={`lg:min-h-0 lg:flex-1 lg:scrollbar-thin lg:overflow-y-auto lg:pb-4 ${rail ? 'lg:px-2' : 'lg:px-3'}`}
          >
            {nav}
          </div>
          <div
            className={`mt-6 border-t border-line bg-white pt-4 text-sm lg:mt-0 lg:shrink-0 lg:py-4 ${
              rail ? 'lg:flex lg:flex-col lg:items-center lg:gap-1 lg:px-0' : 'lg:px-3'
            }`}
          >
            {/* Account card: avatar, name and role; the whole card opens "Mon compte". */}
            <NavLink
              to={adminPaths.account(locale)}
              onClick={() => setOpen(false)}
              aria-label={accountLabel}
              title={rail ? accountLabel : undefined}
              className={({ isActive }) =>
                `group flex min-h-14 items-center gap-3 border px-3 py-2 transition-colors duration-200 ${insetRing} ${
                  isActive
                    ? 'border-line bg-ivory'
                    : 'border-transparent hover:border-line hover:bg-ivory'
                } ${rail ? 'lg:size-12 lg:min-h-0 lg:justify-center lg:p-0' : ''}`
              }
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-semibold tracking-wide text-ivory ring-2 ring-champagne/40 ring-offset-2 ring-offset-white"
              >
                {initials(user.fullName, user.username)}
              </span>
              <span className={`min-w-0 flex-1 ${rail ? 'lg:hidden' : ''}`}>
                <span className="block truncate text-sm font-medium text-charcoal">
                  {user.fullName}
                </span>
                <span className="block truncate text-xs text-muted">
                  {t('adminUsers', `role_${user.role}`)}
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className={`size-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-forest motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5 ${rail ? 'lg:hidden' : ''}`}
              />
            </NavLink>
            {/* Two equal actions on one line: language and sign-out. */}
            <div
              className={`mt-2 flex items-center justify-between gap-1 ${rail ? 'lg:mt-1 lg:flex-col lg:gap-1' : ''}`}
            >
              <LanguageSwitcher
                compact={rail}
                plain
                icon={
                  <Languages
                    className={`size-4 shrink-0 ${rail ? 'lg:hidden' : ''}`}
                    aria-hidden="true"
                  />
                }
                className={`${footerAction} ps-3 pe-2 hover:bg-ivory ${rail ? 'lg:size-10 lg:px-0' : ''}`}
              />
              <button
                type="button"
                onClick={logout}
                {...railName(t('admin', 'logout'))}
                className={`${footerAction} ps-2 pe-3 text-muted hover:bg-danger/5 hover:text-danger ${rail ? 'lg:size-10 lg:px-0' : ''}`}
              >
                <LogOut className="size-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                <span className={labelClass}>{t('admin', 'logout')}</span>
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

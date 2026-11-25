import type { ComponentType } from 'react';
import {
  createBrowserRouter,
  redirect,
  type LoaderFunctionArgs,
  type ShouldRevalidateFunctionArgs,
} from 'react-router';
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/i18n';
import { LocaleBoundary } from './LocaleBoundary';
import {
  fetchAttributeFacets,
  fetchBrands,
  fetchCategories,
  fetchPage,
  fetchPublishedPages,
  fetchProduct,
  fetchProducts,
  fetchSettings,
} from '@/services/catalog';
import { SiteLayout, type LayoutData } from '@/components/layout/SiteLayout';
import type { HomeData } from '@/pages/HomePage';
import type { CatalogData } from '@/pages/CatalogPage';
import type { ProductData } from '@/pages/ProductPage';
import { ErrorPage } from '@/pages/ErrorPage';
import type { InfoPageLoaderData } from '@/pages/InfoPage';
import type { CheckoutData } from '@/pages/CheckoutPage';
import { fetchDeliveryRates } from '@/services/orders';
import { ApiError } from '@/services/api';
import { adminPaths } from '@/lib/paths';
import {
  adminMe,
  fetchAdminAttribute,
  fetchAdminAttributes,
  fetchAdminBrands,
  fetchAdminCategories,
  fetchAdminCategory,
  fetchAdminDeliveryRates,
  fetchAdminOrder,
  fetchAdminOrders,
  fetchAdminFaq,
  fetchAdminPages,
  fetchAdminProduct,
  fetchAdminProducts,
  fetchAdminSettings,
  fetchDashboard,
  fetchStockMovements,
  fetchUser,
  fetchUsers,
} from '@/services/admin';
import type { AdminLayoutData } from '@/features/admin/AdminLayout';
import type { AdminOrdersData } from '@/pages/admin/AdminOrdersPage';
import type { AdminOrderData } from '@/pages/admin/AdminOrderDetailPage';
import type { AdminBoutiqueData } from '@/pages/admin/AdminBoutiquePage';
import type { AdminDeliveryData } from '@/pages/admin/AdminDeliveryPage';
import type { AdminSettingsData } from '@/pages/admin/AdminSettingsPage';
import type { AdminPagesData } from '@/pages/admin/AdminPagesPage';
import type { AdminProductsData } from '@/pages/admin/AdminProductsPage';
import type { AdminProductEditData } from '@/pages/admin/AdminProductEditPage';
import type { AdminCategoriesData } from '@/pages/admin/AdminCategoriesPage';
import type { AdminBrandsData } from '@/pages/admin/AdminBrandsPage';
import type { AdminAttributesData } from '@/pages/admin/AdminAttributesPage';
import type { AdminCategoryEditData } from '@/pages/admin/AdminCategoryEditPage';
import type { AdminBrandEditData } from '@/pages/admin/AdminBrandEditPage';
import type { AdminAttributeEditData } from '@/pages/admin/AdminAttributeEditPage';
import type { AdminInventoryData } from '@/pages/admin/AdminInventoryPage';
import type { AdminUsersData } from '@/pages/admin/AdminUsersPage';
import type { AdminUserEditData } from '@/pages/admin/AdminUserEditPage';
import {
  ALL_STAFF,
  adminOnlyRedirect,
  landingPath,
  needsAccountSetup,
} from '@/features/admin/access';
import { isMovementType } from '@/features/admin/inventory/movements';
import type { AdminUser, OrderSource, OrderStatus } from '@/types/admin';
import { queryFromSearchParams } from '@/features/catalog/query';
import { loadHomeSelection } from '@/features/catalog/home-selection';

/**
 * Route pages are loaded on demand (D-047): React Router fetches a page's code in parallel with
 * its loader, so the storefront no longer downloads the admin panel and vice versa.
 */
function lazyPage<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => ({ Component: (await load())[name] });
}

function detectLocale(): Locale {
  const stored = (() => {
    try {
      return localStorage.getItem('orologio:locale');
    } catch {
      return null;
    }
  })();
  if (isLocale(stored ?? undefined)) return stored as Locale;
  return navigator.language.toLowerCase().startsWith('ar') ? 'ar' : DEFAULT_LOCALE;
}

async function layoutLoader({ params, request }: LoaderFunctionArgs): Promise<LayoutData> {
  if (!isLocale(params.locale)) throw redirect(`/${DEFAULT_LOCALE}`);
  try {
    localStorage.setItem('orologio:locale', params.locale);
  } catch {
    /* storage unavailable */
  }
  const [categories, settings, pages] = await Promise.all([
    fetchCategories(request.signal),
    fetchSettings(request.signal).catch(() => null),
    // Without the list, no page link is shown rather than links that may lead nowhere.
    fetchPublishedPages(request.signal).catch(() => []),
  ]);
  return { categories, settings, pages };
}

async function homeLoader({ request }: LoaderFunctionArgs): Promise<HomeData> {
  const [selection, brands] = await Promise.all([
    // Featured products, or the newest ones when none is featured (D-038).
    loadHomeSelection(fetchProducts, request.signal),
    // The brand band is optional: if brands cannot load, the home page still renders without it.
    fetchBrands(request.signal).catch((): Awaited<ReturnType<typeof fetchBrands>> => []),
  ]);
  return {
    selection,
    brands: brands.filter((b): b is HomeData['brands'][number] => Boolean(b.imageUrl)),
  };
}

async function catalogLoader({ params, request }: LoaderFunctionArgs): Promise<CatalogData> {
  const url = new URL(request.url);
  const categorySlug = params.categorySlug;
  const categories = categorySlug ? await fetchCategories(request.signal) : [];
  const category = categorySlug ? (categories.find((c) => c.slug === categorySlug) ?? null) : null;
  if (categorySlug && !category) throw new Response('Not found', { status: 404 });

  const query = queryFromSearchParams(
    url.searchParams,
    category ? { category: category.slug } : {},
  );
  const [{ products, meta }, brands, facets] = await Promise.all([
    fetchProducts(query, request.signal),
    fetchBrands(request.signal),
    // Attribute filters are optional: if their counts cannot load, the catalog still renders.
    fetchAttributeFacets(query, request.signal).catch(() => []),
  ]);
  return { products, meta, brands, category, facets };
}

async function productLoader({ params, request }: LoaderFunctionArgs): Promise<ProductData> {
  const product = await fetchProduct(params.slug ?? '', request.signal);
  const firstCategory = product.categories[0];
  const related = firstCategory
    ? (await fetchProducts({ category: firstCategory.slug, pageSize: 5 }, request.signal)).products
        .filter((p) => p.id !== product.id)
        .slice(0, 4)
    : [];
  return { product, related };
}

function localeOf(params: LoaderFunctionArgs['params']): Locale {
  return isLocale(params.locale) ? params.locale : DEFAULT_LOCALE;
}

/** The signed-in user; a 401 sends the visitor to the sign-in page. */
async function signedInUser(locale: Locale): Promise<AdminUser> {
  try {
    return await adminMe();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) throw redirect(adminPaths.login(locale));
    throw err;
  }
}

/**
 * Admin pages require a session, and the account must be complete first: a password set by an
 * admin replaced (D-040) and a phone entered by accounts migrated from email sign-in (D-041).
 * Child loaders run in parallel with this one; a redirect thrown here wins over their errors.
 */
async function adminLoader({ params }: LoaderFunctionArgs): Promise<AdminLayoutData> {
  const locale = localeOf(params);
  const user = await signedInUser(locale);
  if (needsAccountSetup(user)) throw redirect(adminPaths.passwordSetup(locale));
  // Badge on "Commandes": website orders waiting for confirmation. Optional, never blocks the page.
  const pendingOrders = await fetchAdminOrders({ status: 'PENDING', pageSize: 1 })
    .then((r) => r.meta.total)
    .catch(() => null);
  return { user, pendingOrders };
}

/** Sends a seller who opened an admin-only screen to the boutique sale (D-040). */
async function requireAdmin(locale: Locale): Promise<void> {
  // A failure here (401, network) is the layout loader's to report.
  const user = await adminMe().catch(() => null);
  const to = user && adminOnlyRedirect(user, locale);
  if (to) throw redirect(to);
}

/**
 * Wraps an admin-only loader. The role check and the data request run together; when the check
 * redirects, the redirect wins over the 403 the data request gets for a seller.
 */
function adminOnly<T>(loader: (args: LoaderFunctionArgs) => Promise<T> | T) {
  return async (args: LoaderFunctionArgs): Promise<T> => {
    const [check, data] = await Promise.allSettled([
      requireAdmin(localeOf(args.params)),
      Promise.resolve().then(() => loader(args)),
    ]);
    if (check.status === 'rejected') throw check.reason;
    if (data.status === 'rejected') throw data.reason;
    return data.value;
  };
}

/** Standalone account setup (password and/or phone): only for a signed-in user who still needs it. */
async function passwordSetupLoader({ params }: LoaderFunctionArgs): Promise<{ user: AdminUser }> {
  const locale = localeOf(params);
  const user = await signedInUser(locale);
  if (!needsAccountSetup(user)) throw redirect(landingPath(locale, user.role));
  return { user };
}

async function adminUsersLoader({ request }: LoaderFunctionArgs): Promise<AdminUsersData> {
  const p = new URL(request.url).searchParams;
  const role = p.get('role');
  const status = p.get('status');
  return fetchUsers(
    {
      page: Number(p.get('page') ?? 1) || 1,
      search: p.get('search')?.trim() || undefined,
      role: ALL_STAFF.find((r) => r === role),
      status: status === 'active' || status === 'inactive' ? status : undefined,
    },
    request.signal,
  );
}

/** Serves both the "new" route (no id) and the edit route. */
async function adminUserLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<AdminUserEditData> {
  return { user: params.id ? await fetchUser(params.id, request.signal) : null };
}

async function adminOrdersLoader({ request }: LoaderFunctionArgs): Promise<AdminOrdersData> {
  const p = new URL(request.url).searchParams;
  const toIso = (value: string | null, endOfDay: boolean) => {
    if (!value) return undefined;
    const d = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  };
  return fetchAdminOrders(
    {
      page: Number(p.get('page') ?? 1) || 1,
      status: (p.get('status') as OrderStatus) || undefined,
      source: (p.get('source') as OrderSource) || undefined,
      search: p.get('search') || undefined,
      from: toIso(p.get('from'), false),
      to: toIso(p.get('to'), true),
    },
    request.signal,
  );
}

async function adminProductsLoader({ request }: LoaderFunctionArgs): Promise<AdminProductsData> {
  const p = new URL(request.url).searchParams;
  const published = p.get('isPublished');
  const featured = p.get('isFeatured');
  return fetchAdminProducts(
    {
      page: Number(p.get('page') ?? 1) || 1,
      search: p.get('search')?.trim() || undefined,
      isPublished: published === 'true' || published === 'false' ? published : undefined,
      isFeatured: featured === 'true' || featured === 'false' ? featured : undefined,
    },
    request.signal,
  );
}

/** Serves both the "new" route (no id) and the edit route. */
async function adminProductLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<AdminProductEditData> {
  const [product, categories, brands, attributes, featured] = await Promise.all([
    params.id ? fetchAdminProduct(params.id, request.signal) : null,
    fetchAdminCategories(request.signal),
    fetchAdminBrands(request.signal),
    fetchAdminAttributes(request.signal),
    // Only the featured slots are needed (D-039): the smallest page of the list carries them.
    fetchAdminProducts({ pageSize: 1 }, request.signal).then((r) => r.featured),
  ]);
  return { product, categories, brands, attributes, featured };
}

// Category, brand and attribute forms serve both the "new" route (no id) and the edit route.
async function adminCategoryLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<AdminCategoryEditData> {
  return {
    category: params.id ? await fetchAdminCategory(params.id, request.signal) : null,
  };
}

/** The API has no single-brand read, so the brand is picked from the list. */
async function adminBrandLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<AdminBrandEditData> {
  if (!params.id) return { brand: null };
  const brand = (await fetchAdminBrands(request.signal)).find((b) => b.id === params.id);
  if (!brand) throw new Response('Not found', { status: 404 });
  return { brand };
}

async function adminAttributeLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<AdminAttributeEditData> {
  return {
    attribute: params.id ? await fetchAdminAttribute(params.id, request.signal) : null,
  };
}

async function adminInventoryLoader({ request }: LoaderFunctionArgs): Promise<AdminInventoryData> {
  const p = new URL(request.url).searchParams;
  const type = p.get('type');
  return fetchStockMovements(
    {
      page: Number(p.get('page') ?? 1) || 1,
      search: p.get('search')?.trim() || undefined,
      type: isMovementType(type) ? type : undefined,
      productId: p.get('productId') || undefined,
    },
    request.signal,
  );
}

/** Opening or closing the adjust panel (`?adjust=1`) alone does not refetch the movements. */
function inventoryShouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  const withoutPanel = (url: URL) => {
    const p = new URLSearchParams(url.search);
    p.delete('adjust');
    p.sort();
    return `${url.pathname}?${p}`;
  };
  if (currentUrl.href !== nextUrl.href && withoutPanel(currentUrl) === withoutPanel(nextUrl)) {
    return false;
  }
  return defaultShouldRevalidate;
}

const adminRoutes = [
  {
    path: 'admin/login',
    lazy: lazyPage(() => import('@/pages/admin/AdminLoginPage'), 'AdminLoginPage'),
  },
  {
    path: 'admin/password',
    lazy: lazyPage(() => import('@/pages/admin/AdminPasswordSetupPage'), 'AdminPasswordSetupPage'),
    loader: passwordSetupLoader,
  },
  {
    id: 'admin',
    path: 'admin',
    lazy: lazyPage(() => import('@/features/admin/AdminLayout'), 'AdminLayout'),
    loader: adminLoader,
    children: [
      {
        index: true,
        lazy: lazyPage(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage'),
        loader: adminOnly(({ request }: LoaderFunctionArgs) => fetchDashboard(request.signal)),
      },
      {
        path: 'orders',
        lazy: lazyPage(() => import('@/pages/admin/AdminOrdersPage'), 'AdminOrdersPage'),
        loader: adminOrdersLoader,
      },
      {
        path: 'boutique',
        lazy: lazyPage(() => import('@/pages/admin/AdminBoutiquePage'), 'AdminBoutiquePage'),
        // Store name, address and phone for the printed receipt (public settings: D-040).
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminBoutiqueData> => ({
          settings: await fetchSettings(request.signal),
        }),
      },
      {
        path: 'orders/:id',
        lazy: lazyPage(() => import('@/pages/admin/AdminOrderDetailPage'), 'AdminOrderDetailPage'),
        loader: async ({ params, request }: LoaderFunctionArgs): Promise<AdminOrderData> => ({
          order: await fetchAdminOrder(params.id ?? '', request.signal),
        }),
      },
      {
        path: 'products',
        lazy: lazyPage(() => import('@/pages/admin/AdminProductsPage'), 'AdminProductsPage'),
        loader: adminOnly(adminProductsLoader),
      },
      {
        path: 'products/new',
        lazy: lazyPage(() => import('@/pages/admin/AdminProductEditPage'), 'AdminProductEditPage'),
        loader: adminOnly(adminProductLoader),
      },
      {
        path: 'products/:id',
        lazy: lazyPage(() => import('@/pages/admin/AdminProductEditPage'), 'AdminProductEditPage'),
        loader: adminOnly(adminProductLoader),
      },
      {
        path: 'categories',
        lazy: lazyPage(() => import('@/pages/admin/AdminCategoriesPage'), 'AdminCategoriesPage'),
        loader: adminOnly(
          async ({ request }: LoaderFunctionArgs): Promise<AdminCategoriesData> => ({
            categories: await fetchAdminCategories(request.signal),
          }),
        ),
      },
      {
        path: 'categories/new',
        lazy: lazyPage(
          () => import('@/pages/admin/AdminCategoryEditPage'),
          'AdminCategoryEditPage',
        ),
        loader: adminOnly(adminCategoryLoader),
      },
      {
        path: 'categories/:id',
        lazy: lazyPage(
          () => import('@/pages/admin/AdminCategoryEditPage'),
          'AdminCategoryEditPage',
        ),
        loader: adminOnly(adminCategoryLoader),
      },
      {
        path: 'brands',
        lazy: lazyPage(() => import('@/pages/admin/AdminBrandsPage'), 'AdminBrandsPage'),
        loader: adminOnly(async ({ request }: LoaderFunctionArgs): Promise<AdminBrandsData> => ({
          brands: await fetchAdminBrands(request.signal),
        })),
      },
      {
        path: 'brands/new',
        lazy: lazyPage(() => import('@/pages/admin/AdminBrandEditPage'), 'AdminBrandEditPage'),
        loader: adminOnly(adminBrandLoader),
      },
      {
        path: 'brands/:id',
        lazy: lazyPage(() => import('@/pages/admin/AdminBrandEditPage'), 'AdminBrandEditPage'),
        loader: adminOnly(adminBrandLoader),
      },
      {
        path: 'attributes',
        lazy: lazyPage(() => import('@/pages/admin/AdminAttributesPage'), 'AdminAttributesPage'),
        loader: adminOnly(
          async ({ request }: LoaderFunctionArgs): Promise<AdminAttributesData> => ({
            attributes: await fetchAdminAttributes(request.signal),
          }),
        ),
      },
      {
        path: 'attributes/new',
        lazy: lazyPage(
          () => import('@/pages/admin/AdminAttributeEditPage'),
          'AdminAttributeEditPage',
        ),
        loader: adminOnly(adminAttributeLoader),
      },
      {
        path: 'attributes/:id',
        lazy: lazyPage(
          () => import('@/pages/admin/AdminAttributeEditPage'),
          'AdminAttributeEditPage',
        ),
        loader: adminOnly(adminAttributeLoader),
      },
      {
        path: 'inventory',
        lazy: lazyPage(() => import('@/pages/admin/AdminInventoryPage'), 'AdminInventoryPage'),
        loader: adminOnly(adminInventoryLoader),
        shouldRevalidate: inventoryShouldRevalidate,
      },
      {
        path: 'delivery',
        lazy: lazyPage(() => import('@/pages/admin/AdminDeliveryPage'), 'AdminDeliveryPage'),
        loader: adminOnly(async ({ request }: LoaderFunctionArgs): Promise<AdminDeliveryData> => ({
          wilayas: await fetchAdminDeliveryRates(request.signal),
        })),
      },
      {
        path: 'settings',
        lazy: lazyPage(() => import('@/pages/admin/AdminSettingsPage'), 'AdminSettingsPage'),
        loader: adminOnly(async ({ request }: LoaderFunctionArgs): Promise<AdminSettingsData> => ({
          settings: await fetchAdminSettings(request.signal),
        })),
      },
      {
        path: 'pages',
        lazy: lazyPage(() => import('@/pages/admin/AdminPagesPage'), 'AdminPagesPage'),
        loader: adminOnly(async ({ request }: LoaderFunctionArgs): Promise<AdminPagesData> => {
          const [pages, faq] = await Promise.all([
            fetchAdminPages(request.signal),
            fetchAdminFaq(request.signal),
          ]);
          return { pages, faq };
        }),
      },
      {
        path: 'users',
        lazy: lazyPage(() => import('@/pages/admin/AdminUsersPage'), 'AdminUsersPage'),
        loader: adminOnly(adminUsersLoader),
      },
      {
        path: 'users/new',
        lazy: lazyPage(() => import('@/pages/admin/AdminUserEditPage'), 'AdminUserEditPage'),
        loader: adminOnly(adminUserLoader),
      },
      {
        path: 'users/:id',
        lazy: lazyPage(() => import('@/pages/admin/AdminUserEditPage'), 'AdminUserEditPage'),
        loader: adminOnly(adminUserLoader),
      },
      {
        path: 'account',
        lazy: lazyPage(() => import('@/pages/admin/AdminAccountPage'), 'AdminAccountPage'),
      },
    ],
  },
];

export const router = createBrowserRouter([
  { path: '/', loader: () => redirect(`/${detectLocale()}`) },
  {
    path: '/:locale',
    element: <LocaleBoundary />,
    errorElement: <ErrorPage />,
    children: [
      ...adminRoutes,
      {
        id: 'layout',
        element: <SiteLayout />,
        loader: layoutLoader,
        children: [
          {
            index: true,
            lazy: lazyPage(() => import('@/pages/HomePage'), 'HomePage'),
            loader: homeLoader,
          },
          {
            path: 'shop',
            lazy: lazyPage(() => import('@/pages/CatalogPage'), 'CatalogPage'),
            loader: catalogLoader,
          },
          {
            path: 'shop/:categorySlug',
            lazy: lazyPage(() => import('@/pages/CatalogPage'), 'CatalogPage'),
            loader: catalogLoader,
          },
          {
            path: 'product/:slug',
            lazy: lazyPage(() => import('@/pages/ProductPage'), 'ProductPage'),
            loader: productLoader,
          },
          { path: 'cart', lazy: lazyPage(() => import('@/pages/CartPage'), 'CartPage') },
          {
            path: 'checkout',
            lazy: lazyPage(() => import('@/pages/CheckoutPage'), 'CheckoutPage'),
            loader: async ({ request }: LoaderFunctionArgs): Promise<CheckoutData> => ({
              rates: await fetchDeliveryRates(request.signal),
            }),
          },
          {
            path: 'order/:orderNumber',
            lazy: lazyPage(() => import('@/pages/OrderConfirmationPage'), 'OrderConfirmationPage'),
          },
          {
            path: 'pages/:key',
            lazy: lazyPage(() => import('@/pages/InfoPage'), 'InfoPage'),
            // Keys are upper case in the API; /pages/faq works as well as /pages/FAQ.
            loader: async ({
              params,
              request,
            }: LoaderFunctionArgs): Promise<InfoPageLoaderData> => {
              const key = (params.key ?? '').toUpperCase();
              const [{ page, faq }, pages, rates] = await Promise.all([
                fetchPage(key, request.signal),
                fetchPublishedPages(request.signal).catch(() => []),
                key === 'SHIPPING'
                  ? fetchDeliveryRates(request.signal).catch(() => null)
                  : Promise.resolve(null),
              ]);
              return { page, faq, pages, rates };
            },
          },
          {
            path: '*',
            loader: () => {
              throw new Response('Not found', { status: 404 });
            },
          },
        ],
      },
    ],
  },
]);

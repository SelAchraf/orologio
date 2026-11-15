import { createBrowserRouter, redirect, type LoaderFunctionArgs } from 'react-router';
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/i18n';
import { LocaleBoundary } from './LocaleBoundary';
import {
  fetchBrands,
  fetchCategories,
  fetchPage,
  fetchProduct,
  fetchProducts,
  fetchSettings,
} from '@/services/catalog';
import { SiteLayout, type LayoutData } from '@/components/layout/SiteLayout';
import { HomePage, type HomeData } from '@/pages/HomePage';
import { CatalogPage, type CatalogData } from '@/pages/CatalogPage';
import { ProductPage, type ProductData } from '@/pages/ProductPage';
import { ErrorPage } from '@/pages/ErrorPage';
import { InfoPage } from '@/pages/InfoPage';
import { CartPage } from '@/pages/CartPage';
import { CheckoutPage, type CheckoutData } from '@/pages/CheckoutPage';
import { OrderConfirmationPage } from '@/pages/OrderConfirmationPage';
import { fetchDeliveryRates } from '@/services/orders';
import { ApiError } from '@/services/api';
import { adminPaths } from '@/lib/paths';
import {
  adminMe,
  fetchAdminDeliveryRates,
  fetchAdminOrder,
  fetchAdminOrders,
  fetchAdminPages,
  fetchAdminSettings,
  fetchDashboard,
} from '@/services/admin';
import { AdminLayout, type AdminLayoutData } from '@/features/admin/AdminLayout';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminOrdersPage, type AdminOrdersData } from '@/pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage, type AdminOrderData } from '@/pages/admin/AdminOrderDetailPage';
import { AdminNewOrderPage, type AdminNewOrderData } from '@/pages/admin/AdminNewOrderPage';
import { AdminDeliveryPage, type AdminDeliveryData } from '@/pages/admin/AdminDeliveryPage';
import { AdminSettingsPage, type AdminSettingsData } from '@/pages/admin/AdminSettingsPage';
import { AdminPagesPage, type AdminPagesData } from '@/pages/admin/AdminPagesPage';
import type { OrderSource, OrderStatus } from '@/types/admin';
import { queryFromSearchParams } from '@/features/catalog/query';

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
  const [categories, settings] = await Promise.all([
    fetchCategories(request.signal),
    fetchSettings(request.signal).catch(() => null),
  ]);
  return { categories, settings };
}

async function homeLoader({ request }: LoaderFunctionArgs): Promise<HomeData> {
  const [featured, newest] = await Promise.all([
    fetchProducts({ featured: true, pageSize: 8 }, request.signal),
    fetchProducts({ sort: 'newest', pageSize: 8 }, request.signal),
  ]);
  const featuredIds = new Set(featured.products.map((p) => p.id));
  return {
    featured: featured.products,
    newArrivals: newest.products.filter((p) => !featuredIds.has(p.id)).slice(0, 4),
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
  const [{ products, meta }, brands] = await Promise.all([
    fetchProducts(query, request.signal),
    fetchBrands(request.signal),
  ]);
  return { products, meta, brands, category };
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

/** Admin pages require a session; a 401 sends the user to the sign-in page. */
async function adminLoader({ params, request }: LoaderFunctionArgs): Promise<AdminLayoutData> {
  const locale = isLocale(params.locale) ? params.locale : DEFAULT_LOCALE;
  try {
    return { user: await adminMe(request.signal) };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) throw redirect(adminPaths.login(locale));
    throw err;
  }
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

const adminRoutes = [
  { path: 'admin/login', element: <AdminLoginPage /> },
  {
    id: 'admin',
    path: 'admin',
    element: <AdminLayout />,
    loader: adminLoader,
    children: [
      {
        index: true,
        element: <AdminDashboardPage />,
        loader: ({ request }: LoaderFunctionArgs) => fetchDashboard(request.signal),
      },
      { path: 'orders', element: <AdminOrdersPage />, loader: adminOrdersLoader },
      {
        path: 'orders/new',
        element: <AdminNewOrderPage />,
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminNewOrderData> => ({
          rates: await fetchDeliveryRates(request.signal),
        }),
      },
      {
        path: 'orders/:id',
        element: <AdminOrderDetailPage />,
        loader: async ({ params, request }: LoaderFunctionArgs): Promise<AdminOrderData> => ({
          order: await fetchAdminOrder(params.id ?? '', request.signal),
        }),
      },
      {
        path: 'delivery',
        element: <AdminDeliveryPage />,
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminDeliveryData> => ({
          wilayas: await fetchAdminDeliveryRates(request.signal),
        }),
      },
      {
        path: 'settings',
        element: <AdminSettingsPage />,
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminSettingsData> => ({
          settings: await fetchAdminSettings(request.signal),
        }),
      },
      {
        path: 'pages',
        element: <AdminPagesPage />,
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminPagesData> => ({
          pages: await fetchAdminPages(request.signal),
        }),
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
          { index: true, element: <HomePage />, loader: homeLoader },
          { path: 'shop', element: <CatalogPage />, loader: catalogLoader },
          { path: 'shop/:categorySlug', element: <CatalogPage />, loader: catalogLoader },
          { path: 'product/:slug', element: <ProductPage />, loader: productLoader },
          { path: 'cart', element: <CartPage /> },
          {
            path: 'checkout',
            element: <CheckoutPage />,
            loader: async ({ request }: LoaderFunctionArgs): Promise<CheckoutData> => ({
              rates: await fetchDeliveryRates(request.signal),
            }),
          },
          { path: 'order/:orderNumber', element: <OrderConfirmationPage /> },
          {
            path: 'pages/:key',
            element: <InfoPage />,
            loader: async ({ params, request }: LoaderFunctionArgs) => ({
              page: await fetchPage(params.key ?? '', request.signal),
            }),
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

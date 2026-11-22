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
import { HomePage, type HomeData } from '@/pages/HomePage';
import { CatalogPage, type CatalogData } from '@/pages/CatalogPage';
import { ProductPage, type ProductData } from '@/pages/ProductPage';
import { ErrorPage } from '@/pages/ErrorPage';
import { InfoPage, type InfoPageLoaderData } from '@/pages/InfoPage';
import { CartPage } from '@/pages/CartPage';
import { CheckoutPage, type CheckoutData } from '@/pages/CheckoutPage';
import { OrderConfirmationPage } from '@/pages/OrderConfirmationPage';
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
} from '@/services/admin';
import { AdminLayout, type AdminLayoutData } from '@/features/admin/AdminLayout';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminOrdersPage, type AdminOrdersData } from '@/pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage, type AdminOrderData } from '@/pages/admin/AdminOrderDetailPage';
import { AdminBoutiquePage, type AdminBoutiqueData } from '@/pages/admin/AdminBoutiquePage';
import { AdminDeliveryPage, type AdminDeliveryData } from '@/pages/admin/AdminDeliveryPage';
import { AdminSettingsPage, type AdminSettingsData } from '@/pages/admin/AdminSettingsPage';
import { AdminPagesPage, type AdminPagesData } from '@/pages/admin/AdminPagesPage';
import { AdminProductsPage, type AdminProductsData } from '@/pages/admin/AdminProductsPage';
import {
  AdminProductEditPage,
  type AdminProductEditData,
} from '@/pages/admin/AdminProductEditPage';
import { AdminCategoriesPage, type AdminCategoriesData } from '@/pages/admin/AdminCategoriesPage';
import { AdminBrandsPage, type AdminBrandsData } from '@/pages/admin/AdminBrandsPage';
import { AdminAttributesPage, type AdminAttributesData } from '@/pages/admin/AdminAttributesPage';
import {
  AdminCategoryEditPage,
  type AdminCategoryEditData,
} from '@/pages/admin/AdminCategoryEditPage';
import { AdminBrandEditPage, type AdminBrandEditData } from '@/pages/admin/AdminBrandEditPage';
import {
  AdminAttributeEditPage,
  type AdminAttributeEditData,
} from '@/pages/admin/AdminAttributeEditPage';
import { AdminInventoryPage, type AdminInventoryData } from '@/pages/admin/AdminInventoryPage';
import { isMovementType } from '@/features/admin/inventory/movements';
import type { OrderSource, OrderStatus } from '@/types/admin';
import { queryFromSearchParams } from '@/features/catalog/query';
import { loadHomeSelection } from '@/features/catalog/home-selection';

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
        path: 'boutique',
        element: <AdminBoutiquePage />,
        // Store name, address and phone for the printed receipt.
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminBoutiqueData> => ({
          settings: await fetchAdminSettings(request.signal),
        }),
      },
      {
        path: 'orders/:id',
        element: <AdminOrderDetailPage />,
        loader: async ({ params, request }: LoaderFunctionArgs): Promise<AdminOrderData> => ({
          order: await fetchAdminOrder(params.id ?? '', request.signal),
        }),
      },
      { path: 'products', element: <AdminProductsPage />, loader: adminProductsLoader },
      { path: 'products/new', element: <AdminProductEditPage />, loader: adminProductLoader },
      { path: 'products/:id', element: <AdminProductEditPage />, loader: adminProductLoader },
      {
        path: 'categories',
        element: <AdminCategoriesPage />,
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminCategoriesData> => ({
          categories: await fetchAdminCategories(request.signal),
        }),
      },
      { path: 'categories/new', element: <AdminCategoryEditPage />, loader: adminCategoryLoader },
      { path: 'categories/:id', element: <AdminCategoryEditPage />, loader: adminCategoryLoader },
      {
        path: 'brands',
        element: <AdminBrandsPage />,
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminBrandsData> => ({
          brands: await fetchAdminBrands(request.signal),
        }),
      },
      { path: 'brands/new', element: <AdminBrandEditPage />, loader: adminBrandLoader },
      { path: 'brands/:id', element: <AdminBrandEditPage />, loader: adminBrandLoader },
      {
        path: 'attributes',
        element: <AdminAttributesPage />,
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminAttributesData> => ({
          attributes: await fetchAdminAttributes(request.signal),
        }),
      },
      { path: 'attributes/new', element: <AdminAttributeEditPage />, loader: adminAttributeLoader },
      { path: 'attributes/:id', element: <AdminAttributeEditPage />, loader: adminAttributeLoader },
      {
        path: 'inventory',
        element: <AdminInventoryPage />,
        loader: adminInventoryLoader,
        shouldRevalidate: inventoryShouldRevalidate,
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
        loader: async ({ request }: LoaderFunctionArgs): Promise<AdminPagesData> => {
          const [pages, faq] = await Promise.all([
            fetchAdminPages(request.signal),
            fetchAdminFaq(request.signal),
          ]);
          return { pages, faq };
        },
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

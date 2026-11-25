import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { decimal } from '../../lib/money.js';

const LOW_STOCK_THRESHOLD = 3;
const RECENT_ORDERS = 10;
const TOP_LIST = 5;
const TREND_DAYS = 30;
/** A website order still PENDING after this long is flagged as late (needs a call). */
const STALE_PENDING_HOURS = 48;
const DAY = 24 * 60 * 60 * 1000;
/** Algeria is UTC+1 all year (no daylight saving time). */
const ALGIERS_OFFSET = 60 * 60 * 1000;

/** Midnight in Algiers for the day containing `now`, as a UTC instant. */
export function startOfAlgiersDay(now: Date) {
  const local = new Date(now.getTime() + ALGIERS_OFFSET);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - ALGIERS_OFFSET);
}

type RevenueRow = {
  source: 'WEBSITE' | 'BOUTIQUE';
  paymentMethod: 'COD' | 'CASH' | 'CARD';
  _count: { _all: number };
  _sum: {
    subtotal: Prisma.Decimal | null;
    discount: Prisma.Decimal | null;
    total: Prisma.Decimal | null;
  };
};

function figures(rows: RevenueRow[]) {
  const zero = decimal(0);
  const subtotal = rows.reduce((a, r) => a.add(r._sum.subtotal ?? zero), zero);
  const discount = rows.reduce((a, r) => a.add(r._sum.discount ?? zero), zero);
  const deliveredOrders = rows.reduce((n, r) => n + r._count._all, 0);
  const revenue = subtotal.sub(discount);
  return {
    deliveredOrders,
    revenue,
    collected: rows.reduce((a, r) => a.add(r._sum.total ?? zero), zero),
    /** revenue ÷ deliveredOrders, rounded to the centime; 0 without sales. */
    averageOrder: deliveredOrders ? revenue.div(deliveredOrders).toDecimalPlaces(2) : zero,
  };
}

function revenueBreakdown(rows: RevenueRow[]) {
  const boutique = rows.filter((r) => r.source === 'BOUTIQUE');
  return {
    ...figures(rows),
    byChannel: {
      WEBSITE: figures(rows.filter((r) => r.source === 'WEBSITE')),
      BOUTIQUE: {
        ...figures(boutique),
        byPayment: {
          CASH: figures(boutique.filter((r) => r.paymentMethod === 'CASH')),
          CARD: figures(boutique.filter((r) => r.paymentMethod === 'CARD')),
        },
      },
    },
  };
}

/**
 * DELIVERED orders delivered in [since, until) (by deliveredAt), grouped by channel and payment
 * method. Without `since`, all time.
 */
function deliveredSince(since?: Date, until?: Date) {
  return prisma.order.groupBy({
    by: ['source', 'paymentMethod'],
    where: {
      status: 'DELIVERED',
      ...(since || until
        ? { deliveredAt: { ...(since ? { gte: since } : {}), ...(until ? { lt: until } : {}) } }
        : {}),
    },
    _sum: { subtotal: true, discount: true, total: true },
    _count: { _all: true },
  });
}

/** `YYYY-MM-DD` of the Algiers calendar day containing `instant`. */
export function algiersDate(instant: Date) {
  return new Date(instant.getTime() + ALGIERS_OFFSET).toISOString().slice(0, 10);
}

type TrendRow = { day: string; source: 'WEBSITE' | 'BOUTIQUE'; sales: number; revenue: string };

/**
 * Delivered revenue per Algiers day and channel for the last `TREND_DAYS` days (today included),
 * with every day present (zero when nothing was delivered).
 */
async function dailyTrend(now: Date) {
  const since = new Date(startOfAlgiersDay(now).getTime() - (TREND_DAYS - 1) * DAY);
  const rows = await prisma.$queryRaw<TrendRow[]>`
    SELECT to_char(("deliveredAt" + interval '1 hour')::date, 'YYYY-MM-DD') AS day,
           "source"::text AS source,
           count(*)::int AS sales,
           sum("subtotal" - "discount")::text AS revenue
    FROM "orders"
    WHERE "status" = 'DELIVERED' AND "deliveredAt" >= ${since}
    GROUP BY 1, 2`;
  const cell = (day: string, source: TrendRow['source']) =>
    rows.find((r) => r.day === day && r.source === source);
  return Array.from({ length: TREND_DAYS }, (_, i) => {
    const date = algiersDate(new Date(since.getTime() + i * DAY));
    const website = cell(date, 'WEBSITE');
    const boutique = cell(date, 'BOUTIQUE');
    return {
      date,
      WEBSITE: { sales: website?.sales ?? 0, revenue: decimal(website?.revenue ?? 0) },
      BOUTIQUE: { sales: boutique?.sales ?? 0, revenue: decimal(boutique?.revenue ?? 0) },
    };
  });
}

/** Best sellers among orders delivered since `since`, by units sold (line totals, before discount). */
async function topProducts(since: Date) {
  const rows = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: {
      productId: { not: null },
      order: { status: 'DELIVERED', deliveredAt: { gte: since } },
    },
    _sum: { quantity: true, lineTotal: true },
    orderBy: [{ _sum: { quantity: 'desc' } }, { _sum: { lineTotal: 'desc' } }],
    take: TOP_LIST,
  });
  const ids = rows.map((r) => r.productId).filter((id): id is string => id !== null);
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      nameFr: true,
      nameAr: true,
      images: { select: { url: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
    },
  });
  return rows.flatMap((r) => {
    const p = products.find((x) => x.id === r.productId);
    if (!p) return [];
    return [
      {
        id: p.id,
        nameFr: p.nameFr,
        nameAr: p.nameAr,
        imageUrl: p.images[0]?.url ?? null,
        quantity: r._sum.quantity ?? 0,
        revenue: r._sum.lineTotal ?? decimal(0),
      },
    ];
  });
}

/**
 * Website orders created since `since`: how many ended delivered or cancelled, and the delivery
 * rate = delivered ÷ (delivered + cancelled), null while none is settled.
 */
async function websiteOutcomes(since: Date) {
  const rows = await prisma.order.groupBy({
    by: ['status'],
    where: { source: 'WEBSITE', createdAt: { gte: since } },
    _count: { _all: true },
  });
  const count = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0;
  const created = rows.reduce((n, r) => n + r._count._all, 0);
  const delivered = count('DELIVERED');
  const cancelled = count('CANCELLED');
  const settled = delivered + cancelled;
  return {
    created,
    delivered,
    cancelled,
    open: created - settled,
    deliveryRate: settled ? Math.round((delivered / settled) * 1000) / 10 : null,
  };
}

/** Wilayas with the most website orders created since `since` (cancelled ones excluded). */
async function topWilayas(since: Date) {
  const rows = await prisma.order.groupBy({
    by: ['wilayaCode', 'wilayaName'],
    where: {
      source: 'WEBSITE',
      status: { not: 'CANCELLED' },
      createdAt: { gte: since },
      wilayaCode: { not: null },
    },
    _count: { _all: true },
    _sum: { total: true },
    orderBy: [{ _count: { wilayaCode: 'desc' } }, { wilayaCode: 'asc' }],
    take: TOP_LIST,
  });
  return rows.map((r) => ({
    wilayaCode: r.wilayaCode as number,
    wilayaName: r.wilayaName ?? '',
    orders: r._count._all,
    total: r._sum.total ?? decimal(0),
  }));
}

/**
 * The work waiting for staff, in the order it is done: call and confirm PENDING website orders
 * (the oldest first, late after 48 h, and those that cannot be confirmed because a line exceeds the
 * current stock), prepare CONFIRMED ones, ship PROCESSING ones, collect the cash of SHIPPED ones;
 * plus the sold-out variants of published products.
 */
async function workQueue(now: Date) {
  const staleBefore = new Date(now.getTime() - STALE_PENDING_HOURS * 60 * 60 * 1000);
  const [oldest, stale, pendingLines, transit, outOfStock] = await Promise.all([
    prisma.order.findFirst({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    }),
    prisma.order.count({ where: { status: 'PENDING', createdAt: { lt: staleBefore } } }),
    prisma.orderItem.findMany({
      where: { order: { status: 'PENDING' } },
      select: {
        orderId: true,
        quantity: true,
        variant: { select: { stockQuantity: true, isActive: true } },
      },
    }),
    prisma.order.aggregate({ where: { status: 'SHIPPED' }, _sum: { total: true } }),
    prisma.productVariant.count({
      where: { isActive: true, stockQuantity: { lte: 0 }, product: { isPublished: true } },
    }),
  ]);
  const short = new Set(
    pendingLines
      .filter((l) => !l.variant || !l.variant.isActive || l.variant.stockQuantity < l.quantity)
      .map((l) => l.orderId),
  );
  return {
    oldestPendingAt: oldest?.createdAt ?? null,
    stalePending: stale,
    staleAfterHours: STALE_PENDING_HOURS,
    pendingShortStock: short.size,
    codToCollect: transit._sum.total ?? decimal(0),
    outOfStock,
  };
}

/**
 * Dashboard figures. Definitions (PROJECT §5.2, D-034):
 * - ordersByStatus: all-time count per status.
 * - revenue: DELIVERED orders only. `revenue` = sum of (subtotal − discount): product revenue,
 *   delivery fees excluded (website orders have no discount, so their rule is unchanged).
 *   `collected` = sum of `total`: what the courier collected (website, COD) or what the till took
 *   (boutique: cash or card). A boutique sale is DELIVERED when recorded and leaves the figures
 *   once cancelled (refund). Given for today (Algiers time), the last 30 days and all time, by
 *   deliveredAt, with a split per channel and, for the boutique, per payment method.
 *   `averageOrder` = revenue ÷ delivered orders. `previous30Days` covers the 30 days before
 *   `last30Days`, for the trend arrow.
 * - trend: delivered revenue and sales per Algiers day for the last 30 days, per channel.
 * - newOrders7d: orders created in the last 7 days, by channel.
 * - queue: see `workQueue`.
 * - topProducts30d: products with the most units in orders delivered in the last 30 days.
 * - website30d: outcome of website orders created in the last 30 days (`websiteOutcomes`).
 * - topWilayas30d: wilayas with the most non-cancelled website orders created in the last 30 days.
 * - lowStock: active variants of published products at or below the threshold.
 */
export async function summary() {
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY);
  const since60 = new Date(now.getTime() - 60 * DAY);
  const since7 = new Date(now.getTime() - 7 * DAY);

  const [
    byStatus,
    deliveredToday,
    delivered30,
    deliveredAll,
    bySource7,
    lowStockRows,
    products,
    recent,
    deliveredPrev30,
    trend,
    queue,
    best,
    website30d,
    wilayas,
  ] = await Promise.all([
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    deliveredSince(startOfAlgiersDay(now)),
    deliveredSince(since30),
    deliveredSince(),
    prisma.order.groupBy({
      by: ['source'],
      where: { createdAt: { gte: since7 } },
      _count: { _all: true },
    }),
    prisma.productVariant.findMany({
      where: {
        isActive: true,
        stockQuantity: { lte: LOW_STOCK_THRESHOLD },
        product: { isPublished: true },
      },
      select: {
        id: true,
        sku: true,
        nameFr: true,
        nameAr: true,
        stockQuantity: true,
        product: { select: { id: true, nameFr: true, nameAr: true, slug: true } },
      },
      orderBy: [{ stockQuantity: 'asc' }, { sku: 'asc' }],
      take: 10,
    }),
    prisma.product.groupBy({ by: ['isPublished'], _count: { _all: true } }),
    prisma.order.findMany({
      select: {
        id: true,
        orderNumber: true,
        source: true,
        status: true,
        paymentMethod: true,
        customerName: true,
        wilayaName: true,
        total: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: RECENT_ORDERS,
    }),
    deliveredSince(since60, since30),
    dailyTrend(now),
    workQueue(now),
    topProducts(since30),
    websiteOutcomes(since30),
    topWilayas(since30),
  ]);

  const statuses = [
    'PENDING',
    'CONFIRMED',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ] as const;
  const ordersByStatus = Object.fromEntries(
    statuses.map((s) => [s, byStatus.find((r) => r.status === s)?._count._all ?? 0]),
  ) as Record<(typeof statuses)[number], number>;

  return {
    generatedAt: now,
    ordersByStatus,
    newOrders7d: {
      WEBSITE: bySource7.find((r) => r.source === 'WEBSITE')?._count._all ?? 0,
      BOUTIQUE: bySource7.find((r) => r.source === 'BOUTIQUE')?._count._all ?? 0,
    },
    revenue: {
      today: revenueBreakdown(deliveredToday),
      last30Days: revenueBreakdown(delivered30),
      previous30Days: revenueBreakdown(deliveredPrev30),
      allTime: revenueBreakdown(deliveredAll),
    },
    products: {
      published: products.find((p) => p.isPublished)?._count._all ?? 0,
      unpublished: products.find((p) => !p.isPublished)?._count._all ?? 0,
    },
    lowStock: { threshold: LOW_STOCK_THRESHOLD, variants: lowStockRows },
    recentOrders: recent,
    queue,
    trend,
    topProducts30d: best,
    website30d,
    topWilayas30d: wilayas,
  };
}

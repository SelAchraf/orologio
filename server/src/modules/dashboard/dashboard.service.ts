import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { decimal } from '../../lib/money.js';

const LOW_STOCK_THRESHOLD = 3;
const RECENT_ORDERS = 10;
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
  return {
    deliveredOrders: rows.reduce((n, r) => n + r._count._all, 0),
    revenue: subtotal.sub(discount),
    collected: rows.reduce((a, r) => a.add(r._sum.total ?? zero), zero),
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

/** DELIVERED orders since `since` (by deliveredAt), grouped by channel and payment method. */
function deliveredSince(since?: Date) {
  return prisma.order.groupBy({
    by: ['source', 'paymentMethod'],
    where: { status: 'DELIVERED', ...(since ? { deliveredAt: { gte: since } } : {}) },
    _sum: { subtotal: true, discount: true, total: true },
    _count: { _all: true },
  });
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
 * - newOrders7d: orders created in the last 7 days, by channel.
 * - lowStock: active variants of published products at or below the threshold.
 */
export async function summary() {
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY);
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
      allTime: revenueBreakdown(deliveredAll),
    },
    products: {
      published: products.find((p) => p.isPublished)?._count._all ?? 0,
      unpublished: products.find((p) => !p.isPublished)?._count._all ?? 0,
    },
    lowStock: { threshold: LOW_STOCK_THRESHOLD, variants: lowStockRows },
    recentOrders: recent,
  };
}

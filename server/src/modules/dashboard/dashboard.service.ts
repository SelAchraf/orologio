import { prisma } from '../../lib/prisma.js';
import { decimal } from '../../lib/money.js';

const LOW_STOCK_THRESHOLD = 3;
const RECENT_ORDERS = 10;
const DAY = 24 * 60 * 60 * 1000;

/**
 * Dashboard figures. Definitions (PROJECT §5.2):
 * - ordersByStatus: all-time count per status.
 * - revenue: sum of `subtotal` of DELIVERED orders (product revenue, delivery fees excluded, COD
 *   collected on delivery), plus `collected` = sum of `total` (what the courier collected).
 *   Given for the last 30 days (by deliveredAt) and all time.
 * - newOrders7d: orders created in the last 7 days, by source.
 * - lowStock: active variants of published products at or below the threshold.
 */
export async function summary() {
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY);
  const since7 = new Date(now.getTime() - 7 * DAY);

  const [byStatus, delivered30, deliveredAll, bySource7, lowStockRows, products, recent] =
    await Promise.all([
      prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.order.aggregate({
        where: { status: 'DELIVERED', deliveredAt: { gte: since30 } },
        _sum: { subtotal: true, total: true },
        _count: { _all: true },
      }),
      prisma.order.aggregate({
        where: { status: 'DELIVERED' },
        _sum: { subtotal: true, total: true },
        _count: { _all: true },
      }),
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

  const revenue = (agg: typeof deliveredAll) => ({
    deliveredOrders: agg._count._all,
    revenue: agg._sum.subtotal ?? decimal(0),
    collected: agg._sum.total ?? decimal(0),
  });

  return {
    generatedAt: now,
    ordersByStatus,
    newOrders7d: {
      WEBSITE: bySource7.find((r) => r.source === 'WEBSITE')?._count._all ?? 0,
      WHATSAPP: bySource7.find((r) => r.source === 'WHATSAPP')?._count._all ?? 0,
    },
    revenue: { last30Days: revenue(delivered30), allTime: revenue(deliveredAll) },
    products: {
      published: products.find((p) => p.isPublished)?._count._all ?? 0,
      unpublished: products.find((p) => !p.isPublished)?._count._all ?? 0,
    },
    lowStock: { threshold: LOW_STOCK_THRESHOLD, variants: lowStockRows },
    recentOrders: recent,
  };
}

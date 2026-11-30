import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { paginate, pageMeta } from '../../lib/pagination.js';
import type {
  ChangeStatusInput,
  ListOrdersQuery,
  OrderSource,
  OrderStatus,
  UpdateOrderInput,
} from './admin-orders.schemas.js';

type Tx = Prisma.TransactionClient;

// ---------------------------------------------------------------------------
// Lifecycle (ARCHITECTURE §6, D-018, D-034). The only place transitions are defined.
// ---------------------------------------------------------------------------

/** Website orders walk the delivery lifecycle; DELIVERED and CANCELLED are terminal. */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

/**
 * Boutique sales are created DELIVERED (paid and handed over at the counter). The only change
 * allowed afterwards is a cancellation (refund or return), which puts the stock back.
 */
const BOUTIQUE_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: [],
  CONFIRMED: [],
  PROCESSING: [],
  SHIPPED: [],
  DELIVERED: ['CANCELLED'],
  CANCELLED: [],
};

export function allowedTransitions(source: OrderSource, status: OrderStatus) {
  return (source === 'BOUTIQUE' ? BOUTIQUE_TRANSITIONS : ALLOWED_TRANSITIONS)[status];
}

/** Stock movement types that took stock out for an order and are undone by a cancellation. */
const DECREMENT_TYPES = ['ORDER_CONFIRMED', 'BOUTIQUE_SALE'] as const;

const TIMESTAMP_FIELD: Partial<
  Record<OrderStatus, 'confirmedAt' | 'shippedAt' | 'deliveredAt' | 'cancelledAt'>
> = {
  CONFIRMED: 'confirmedAt',
  SHIPPED: 'shippedAt',
  DELIVERED: 'deliveredAt',
  CANCELLED: 'cancelledAt',
};

// ---------------------------------------------------------------------------
// Selects
// ---------------------------------------------------------------------------

const listSelect = {
  id: true,
  orderNumber: true,
  source: true,
  status: true,
  paymentMethod: true,
  customerName: true,
  customerPhone: true,
  wilayaCode: true,
  wilayaName: true,
  deliveryType: true,
  total: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

const userRef = { select: { id: true, fullName: true } } as const;

const detailSelect = {
  id: true,
  orderNumber: true,
  source: true,
  status: true,
  paymentMethod: true,
  customerName: true,
  customerPhone: true,
  wilayaCode: true,
  wilayaName: true,
  commune: true,
  communeCode: true,
  address: true,
  customerNote: true,
  deliveryType: true,
  subtotal: true,
  discount: true,
  deliveryFee: true,
  total: true,
  internalNote: true,
  cancellationReason: true,
  confirmedAt: true,
  shippedAt: true,
  deliveredAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
  createdBy: userRef,
  items: {
    select: {
      id: true,
      productId: true,
      variantId: true,
      productNameAr: true,
      productNameFr: true,
      variantNameAr: true,
      variantNameFr: true,
      sku: true,
      unitPrice: true,
      quantity: true,
      lineTotal: true,
    },
  },
  statusHistory: {
    select: {
      id: true,
      fromStatus: true,
      toStatus: true,
      note: true,
      createdAt: true,
      changedBy: userRef,
    },
    orderBy: { createdAt: 'asc' },
  },
  stockMovements: {
    select: { id: true, variantId: true, type: true, quantity: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.OrderSelect;

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export async function list(query: ListOrdersQuery) {
  // Only a phone-like search (digits, spaces, +, ., -) is matched against phone numbers; otherwise
  // the digits of an order number such as ORO-AB2C… would match every phone containing them.
  const phoneDigits =
    query.search && /^[\d\s+.-]+$/.test(query.search) ? query.search.replace(/\D/g, '') : '';
  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.source ? { source: query.source } : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { orderNumber: { contains: query.search, mode: 'insensitive' } },
            { customerName: { contains: query.search, mode: 'insensitive' } },
            ...(phoneDigits ? [{ customerPhone: { contains: phoneDigits } }] : []),
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: listSelect,
      orderBy: { createdAt: 'desc' },
      ...paginate(query),
    }),
    prisma.order.count({ where }),
  ]);
  return {
    orders: rows.map(({ _count, ...row }) => ({ ...row, itemCount: _count.items })),
    meta: pageMeta(query, total),
  };
}

function withTransitions<T extends { source: OrderSource; status: OrderStatus }>(order: T) {
  return { ...order, allowedTransitions: allowedTransitions(order.source, order.status) };
}

export async function getDetail(id: string) {
  const order = await prisma.order.findUnique({ where: { id }, select: detailSelect });
  if (!order) throw AppError.notFound('Order not found');
  return withTransitions(order);
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export async function update(id: string, input: UpdateOrderInput) {
  const existing = await prisma.order.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw AppError.notFound('Order not found');
  return withTransitions(
    await prisma.order.update({ where: { id }, data: input, select: detailSelect }),
  );
}

/**
 * Atomically decrements stock for every line and records the movements; fails with 409 if any
 * line lacks stock. Each conditional `UPDATE … WHERE stockQuantity >= n` takes the row lock, so
 * two transactions racing for the last unit cannot both succeed. Used by website confirmation
 * (`ORDER_CONFIRMED`) and boutique sales (`BOUTIQUE_SALE`).
 */
export async function decrementStock(
  tx: Tx,
  orderId: string,
  items: { variantId: string | null; sku: string; quantity: number }[],
  type: (typeof DECREMENT_TYPES)[number] = 'ORDER_CONFIRMED',
  actorId: string | null = null,
) {
  const short: { variantId: string; sku: string }[] = [];
  for (const item of items) {
    if (!item.variantId) {
      short.push({ variantId: '', sku: item.sku });
      continue;
    }
    const updated = await tx.productVariant.updateMany({
      where: { id: item.variantId, stockQuantity: { gte: item.quantity } },
      data: { stockQuantity: { decrement: item.quantity } },
    });
    if (updated.count !== 1) short.push({ variantId: item.variantId, sku: item.sku });
  }
  if (short.length) {
    // Throwing rolls back the decrements already applied in this transaction.
    throw new AppError(409, 'INSUFFICIENT_STOCK', 'Insufficient stock for this order', short);
  }
  await tx.stockMovement.createMany({
    data: items.map((item) => ({
      variantId: item.variantId!,
      orderId,
      type,
      quantity: -item.quantity,
      createdById: actorId,
    })),
  });
}

/** Restores stock exactly once: only if a decrement (confirmation or boutique sale) was recorded and no restore exists. */
async function restoreStock(tx: Tx, orderId: string, actorId: string) {
  const decrements = await tx.stockMovement.findMany({
    where: { orderId, type: { in: [...DECREMENT_TYPES] } },
    select: { variantId: true, quantity: true },
  });
  if (decrements.length === 0) return;
  const alreadyRestored = await tx.stockMovement.count({
    where: { orderId, type: 'ORDER_CANCELLED' },
  });
  if (alreadyRestored > 0) return;

  for (const d of decrements) {
    await tx.productVariant.update({
      where: { id: d.variantId },
      data: { stockQuantity: { increment: -d.quantity } },
    });
  }
  // The @@unique([orderId, variantId, type]) index makes a concurrent double restore impossible.
  await tx.stockMovement.createMany({
    data: decrements.map((d) => ({
      variantId: d.variantId,
      orderId,
      type: 'ORDER_CANCELLED',
      quantity: -d.quantity,
      createdById: actorId,
    })),
  });
}

/**
 * Validated status transition with its stock effects (D-018), the status timestamp, and an audit
 * row. Everything happens in one transaction.
 */
export async function changeStatus(id: string, input: ChangeStatusInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      select: {
        id: true,
        source: true,
        status: true,
        items: { select: { variantId: true, sku: true, quantity: true } },
      },
    });
    if (!order) throw AppError.notFound('Order not found');

    const from = order.status;
    const to = input.status;
    const allowed = allowedTransitions(order.source, from);
    if (!allowed.includes(to)) {
      throw AppError.conflict(`Cannot change status from ${from} to ${to}`, { from, allowed });
    }

    if (to === 'CONFIRMED') await decrementStock(tx, order.id, order.items);
    if (to === 'CANCELLED') await restoreStock(tx, order.id, actorId);

    const stampField = TIMESTAMP_FIELD[to];
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: to,
        ...(stampField ? { [stampField]: new Date() } : {}),
        ...(to === 'CANCELLED' ? { cancellationReason: input.note } : {}),
        statusHistory: {
          create: {
            fromStatus: from,
            toStatus: to,
            note: input.note ?? null,
            changedById: actorId,
          },
        },
      },
    });
    return withTransitions(
      await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: detailSelect }),
    );
  });
}

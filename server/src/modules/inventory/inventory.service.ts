import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { paginate, pageMeta } from '../../lib/pagination.js';
import type {
  AdjustStockInput,
  ListInventoryQuery,
  ListMovementsQuery,
} from './inventory.schemas.js';

/** The product's first image, in the same order as the admin product list (`sortOrder` asc). */
const firstImage = {
  select: { url: true },
  orderBy: { sortOrder: 'asc' },
  take: 1,
} satisfies Prisma.Product$imagesArgs;

const stockRowSelect = {
  id: true,
  sku: true,
  nameAr: true,
  nameFr: true,
  price: true,
  stockQuantity: true,
  isActive: true,
  updatedAt: true,
  product: {
    select: {
      id: true,
      slug: true,
      nameAr: true,
      nameFr: true,
      isPublished: true,
      images: firstImage,
    },
  },
} satisfies Prisma.ProductVariantSelect;

const movementSelect = {
  id: true,
  variantId: true,
  orderId: true,
  type: true,
  quantity: true,
  note: true,
  createdAt: true,
  createdBy: { select: { id: true, fullName: true } },
  variant: {
    select: {
      sku: true,
      nameFr: true,
      nameAr: true,
      stockQuantity: true,
      product: { select: { id: true, nameFr: true, nameAr: true, images: firstImage } },
    },
  },
} satisfies Prisma.StockMovementSelect;

type WithImages<T> = T & { images: { url: string }[] };

/** Replaces `product.images` (0 or 1 entry) with `product.image: { url } | null`. */
function withImage<P extends WithImages<object>>({ images, ...product }: P) {
  return { ...product, image: images[0] ?? null };
}

function stockRow<R extends { product: WithImages<object> }>(row: R) {
  return { ...row, product: withImage(row.product) };
}

function movementRow<M extends { variant: { product: WithImages<object> } }>(movement: M) {
  return {
    ...movement,
    variant: { ...movement.variant, product: withImage(movement.variant.product) },
  };
}

export async function list(query: ListInventoryQuery) {
  const where: Prisma.ProductVariantWhereInput = {
    ...(query.productId ? { productId: query.productId } : {}),
    ...(query.lowStock ? { stockQuantity: { lte: query.threshold } } : {}),
    ...(query.search
      ? {
          OR: [
            { sku: { contains: query.search, mode: 'insensitive' } },
            { nameFr: { contains: query.search, mode: 'insensitive' } },
            { product: { nameFr: { contains: query.search, mode: 'insensitive' } } },
            { product: { nameAr: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
  const [variants, total] = await prisma.$transaction([
    prisma.productVariant.findMany({
      where,
      select: stockRowSelect,
      orderBy: [{ stockQuantity: 'asc' }, { product: { nameFr: 'asc' } }, { sortOrder: 'asc' }],
      ...paginate(query),
    }),
    prisma.productVariant.count({ where }),
  ]);
  return { variants: variants.map(stockRow), meta: pageMeta(query, total) };
}

/**
 * Applies a signed manual stock adjustment atomically and records it in the ledger.
 * Refuses to take stock below zero.
 */
export async function adjust(input: AdjustStockInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: input.variantId },
      select: { id: true },
    });
    if (!variant) throw AppError.notFound('Variant not found');

    const updated = await tx.productVariant.updateMany({
      where: {
        id: input.variantId,
        ...(input.quantity < 0 ? { stockQuantity: { gte: -input.quantity } } : {}),
      },
      data: { stockQuantity: { increment: input.quantity } },
    });
    if (updated.count !== 1) {
      throw AppError.conflict('Adjustment would make stock negative');
    }

    const movement = await tx.stockMovement.create({
      data: {
        variantId: input.variantId,
        type: 'MANUAL_ADJUSTMENT',
        quantity: input.quantity,
        note: input.note ?? null,
        createdById: actorId,
      },
      select: movementSelect,
    });
    const row = await tx.productVariant.findUniqueOrThrow({
      where: { id: input.variantId },
      select: stockRowSelect,
    });
    return { variant: stockRow(row), movement: movementRow(movement) };
  });
}

export async function listMovements(query: ListMovementsQuery) {
  const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
  const where: Prisma.StockMovementWhereInput = {
    ...(query.variantId ? { variantId: query.variantId } : {}),
    ...(query.orderId ? { orderId: query.orderId } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.productId ? { variant: { productId: query.productId } } : {}),
    ...(query.search
      ? {
          OR: [
            { note: contains(query.search) },
            { variant: { sku: contains(query.search) } },
            { variant: { nameFr: contains(query.search) } },
            { variant: { nameAr: contains(query.search) } },
            { variant: { product: { nameFr: contains(query.search) } } },
            { variant: { product: { nameAr: contains(query.search) } } },
          ],
        }
      : {}),
  };
  const [movements, total] = await prisma.$transaction([
    prisma.stockMovement.findMany({
      where,
      select: movementSelect,
      orderBy: { createdAt: 'desc' },
      ...paginate(query),
    }),
    prisma.stockMovement.count({ where }),
  ]);
  return { movements: movements.map(movementRow), meta: pageMeta(query, total) };
}

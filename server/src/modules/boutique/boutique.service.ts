import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { decimal } from '../../lib/money.js';
import { normalizeBarcode } from '../../lib/barcode.js';
import { freeOrderNumber, isUniqueViolation, sum } from '../orders/orders.service.js';
import { decrementStock } from '../orders/admin-orders.service.js';
import type { CreateSaleInput } from './boutique.schemas.js';

const SEARCH_LIMIT = 20;

const saleVariantSelect = {
  id: true,
  sku: true,
  nameAr: true,
  nameFr: true,
  price: true,
  stockQuantity: true,
  product: {
    select: {
      id: true,
      nameAr: true,
      nameFr: true,
      brand: { select: { name: true } },
      images: { select: { url: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
    },
  },
} satisfies Prisma.ProductVariantSelect;

type SaleVariant = Prisma.ProductVariantGetPayload<{ select: typeof saleVariantSelect }>;

function toSaleVariant({ product, ...variant }: SaleVariant) {
  return {
    ...variant,
    product: {
      id: product.id,
      nameAr: product.nameAr,
      nameFr: product.nameFr,
      brand: product.brand?.name ?? null,
      imageUrl: product.images[0]?.url ?? null,
    },
  };
}

/** What the sale screen shows after "Valider la vente" and prints on the receipt. */
const saleSelect = {
  id: true,
  orderNumber: true,
  source: true,
  status: true,
  paymentMethod: true,
  customerName: true,
  customerPhone: true,
  subtotal: true,
  discount: true,
  total: true,
  internalNote: true,
  createdAt: true,
  deliveredAt: true,
  createdBy: { select: { id: true, fullName: true } },
  items: {
    select: {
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
} satisfies Prisma.OrderSelect;

export type MatchedBy = 'SKU' | 'BARCODE' | 'TEXT';

/**
 * Active variants for the sale screen. Exact matches come first: the SKU (case-insensitive, as
 * typed or normalized) or a supplier barcode, after normalizing the term like a scan (D-043);
 * then variants whose SKU, variant or product name, or brand contains the term. Each row says how
 * it matched. Unpublished products are included: an item on the shelf can be sold before it is
 * listed online (D-034). Barcodes themselves are never returned.
 */
export async function searchVariants(search: string) {
  const normalized = normalizeBarcode(search);
  const code = normalized.ok ? normalized.code : null;
  const skuForms = [search, ...(code ? [code] : [])].map((sku) => ({
    sku: { equals: sku, mode: 'insensitive' as const },
  }));
  const contains = { contains: search, mode: 'insensitive' } as const;
  const orderBy = [{ product: { nameFr: 'asc' } }, { sortOrder: 'asc' }] as const;

  const [exact, text] = await Promise.all([
    prisma.productVariant.findMany({
      where: {
        isActive: true,
        OR: [...skuForms, ...(code ? [{ barcodes: { some: { code } } }] : [])],
      },
      select: saleVariantSelect,
      orderBy: [...orderBy],
      take: SEARCH_LIMIT,
    }),
    prisma.productVariant.findMany({
      where: {
        isActive: true,
        OR: [
          { sku: contains },
          { nameFr: contains },
          { nameAr: contains },
          { product: { nameFr: contains } },
          { product: { nameAr: contains } },
          { product: { brand: { name: contains } } },
        ],
      },
      select: saleVariantSelect,
      orderBy: [...orderBy],
      take: SEARCH_LIMIT,
    }),
  ]);

  const skuMatches = new Set([search.toUpperCase(), ...(code ? [code] : [])]);
  const matchedBy = (sku: string): MatchedBy =>
    skuMatches.has(sku.toUpperCase()) ? 'SKU' : 'BARCODE';
  const exactIds = new Set(exact.map((v) => v.id));
  const rows = [
    ...exact
      .map((v) => ({ v, by: matchedBy(v.sku) }))
      .sort((a, b) => Number(b.by === 'SKU') - Number(a.by === 'SKU')),
    ...text.filter((v) => !exactIds.has(v.id)).map((v) => ({ v, by: 'TEXT' as const })),
  ];
  return rows.slice(0, SEARCH_LIMIT).map(({ v, by }) => ({ ...toSaleVariant(v), matchedBy: by }));
}

async function findSale(clientRequestId: string) {
  const order = await prisma.order.findUnique({ where: { clientRequestId }, select: saleSelect });
  if (order && order.source !== 'BOUTIQUE') {
    throw AppError.conflict('This request id belongs to another order');
  }
  return order;
}

/**
 * Records a counter sale in one transaction (D-034): prices from the database, active variants
 * only, enough stock (checked, then decremented with the row-locking conditional update used by
 * website confirmation), an optional discount not above the subtotal, and the order created
 * already DELIVERED with its status history and `BOUTIQUE_SALE` stock movements. A repeated
 * `clientRequestId` returns the sale recorded the first time.
 */
export async function createSale(input: CreateSaleInput, actorId: string) {
  const existing = await findSale(input.clientRequestId);
  if (existing) return { sale: existing, created: false };

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const rows = await tx.productVariant.findMany({
        where: { id: { in: input.lines.map((l) => l.variantId) }, isActive: true },
        select: saleVariantSelect,
      });
      const variants = new Map(rows.map((r) => [r.id, r]));

      const unavailable = input.lines.filter((l) => !variants.has(l.variantId));
      if (unavailable.length) {
        throw new AppError(
          409,
          'ITEMS_UNAVAILABLE',
          'Some items are inactive or no longer exist',
          unavailable.map(({ variantId }) => ({ variantId })),
        );
      }

      const lines = input.lines.map(({ variantId, quantity }) => {
        const v = variants.get(variantId)!;
        return { variant: v, quantity, lineTotal: v.price.mul(quantity) };
      });
      const short = lines.filter((l) => l.variant.stockQuantity < l.quantity);
      if (short.length) {
        throw new AppError(
          409,
          'INSUFFICIENT_STOCK',
          'Some items exceed the available stock',
          short.map((l) => ({
            variantId: l.variant.id,
            sku: l.variant.sku,
            availableQuantity: l.variant.stockQuantity,
          })),
        );
      }

      const subtotal = sum(lines);
      const discount = decimal(input.discount ?? 0);
      if (discount.gt(subtotal)) {
        throw new AppError(400, 'INVALID_DISCOUNT', 'The discount cannot exceed the subtotal', {
          subtotal: subtotal.toString(),
        });
      }

      const now = new Date();
      const order = await tx.order.create({
        data: {
          orderNumber: await freeOrderNumber(tx),
          clientRequestId: input.clientRequestId,
          source: 'BOUTIQUE',
          status: 'DELIVERED',
          paymentMethod: input.paymentMethod,
          deliveryType: 'IN_STORE',
          customerName: input.customerName ?? null,
          customerPhone: input.customerPhone ?? null,
          subtotal,
          discount,
          deliveryFee: decimal(0),
          total: subtotal.sub(discount),
          internalNote: input.internalNote ?? null,
          createdById: actorId,
          confirmedAt: now,
          deliveredAt: now,
          items: {
            create: lines.map(({ variant, quantity, lineTotal }) => ({
              productId: variant.product.id,
              variantId: variant.id,
              productNameAr: variant.product.nameAr,
              productNameFr: variant.product.nameFr,
              variantNameAr: variant.nameAr,
              variantNameFr: variant.nameFr,
              sku: variant.sku,
              unitPrice: variant.price,
              quantity,
              lineTotal,
            })),
          },
          statusHistory: {
            create: { fromStatus: null, toStatus: 'DELIVERED', changedById: actorId },
          },
        },
        select: { id: true },
      });

      await decrementStock(
        tx,
        order.id,
        lines.map(({ variant, quantity }) => ({
          variantId: variant.id,
          sku: variant.sku,
          quantity,
        })),
        'BOUTIQUE_SALE',
        actorId,
      );
      return tx.order.findUniqueOrThrow({ where: { id: order.id }, select: saleSelect });
    });
    return { sale, created: true };
  } catch (err) {
    // A retry raced past the initial lookup: hand back the sale that won.
    if (isUniqueViolation(err)) {
      const winner = await findSale(input.clientRequestId);
      if (winner) return { sale: winner, created: false };
    }
    throw err;
  }
}

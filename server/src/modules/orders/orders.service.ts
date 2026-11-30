import { randomInt } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { decimal } from '../../lib/money.js';
import { findCommune } from '../../lib/communes.js';
import { resolveFee } from '../delivery/delivery.service.js';
import type { CreateOrderInput, LineItemInput, QuoteInput } from './orders.schemas.js';

type Tx = Prisma.TransactionClient;

// ---------------------------------------------------------------------------
// Selects and public shapes
// ---------------------------------------------------------------------------

const sellableVariantSelect = {
  id: true,
  sku: true,
  nameAr: true,
  nameFr: true,
  price: true,
  stockQuantity: true,
  product: {
    select: {
      id: true,
      slug: true,
      nameAr: true,
      nameFr: true,
      images: { select: { url: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
    },
  },
} satisfies Prisma.ProductVariantSelect;

type SellableVariant = Prisma.ProductVariantGetPayload<{ select: typeof sellableVariantSelect }>;

const publicOrderSelect = {
  orderNumber: true,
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
  deliveryFee: true,
  total: true,
  createdAt: true,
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

// ---------------------------------------------------------------------------
// Pricing (server-authoritative — D-002, ARCHITECTURE §5)
// ---------------------------------------------------------------------------

/** Loads the sellable (active variant, published product) rows for the requested items. */
async function loadSellable(tx: Tx, items: LineItemInput[]) {
  const rows = await tx.productVariant.findMany({
    where: {
      id: { in: items.map((i) => i.variantId) },
      isActive: true,
      product: { isPublished: true },
    },
    select: sellableVariantSelect,
  });
  return new Map(rows.map((r) => [r.id, r]));
}

function priceLine(variant: SellableVariant, quantity: number) {
  const unitPrice = variant.price;
  const lineTotal = unitPrice.mul(quantity);
  return {
    variantId: variant.id,
    productId: variant.product.id,
    slug: variant.product.slug,
    productNameAr: variant.product.nameAr,
    productNameFr: variant.product.nameFr,
    variantNameAr: variant.nameAr,
    variantNameFr: variant.nameFr,
    sku: variant.sku,
    imageUrl: variant.product.images[0]?.url ?? null,
    unitPrice,
    quantity,
    lineTotal,
    availableQuantity: variant.stockQuantity,
  };
}

export function sum(lines: { lineTotal: Prisma.Decimal }[]) {
  return lines.reduce((acc, l) => acc.add(l.lineTotal), decimal(0));
}

/**
 * Re-prices a cart from the database and, when delivery is given, adds the delivery fee.
 * Never persists anything. Unavailable or under-stocked items are reported, not rejected,
 * so the cart page can show the customer what changed.
 */
export async function quote(input: QuoteInput) {
  return prisma.$transaction(async (tx) => {
    const sellable = await loadSellable(tx, input.items);
    const unavailableVariantIds = input.items
      .filter((i) => !sellable.has(i.variantId))
      .map((i) => i.variantId);
    const items = input.items
      .filter((i) => sellable.has(i.variantId))
      .map((i) => priceLine(sellable.get(i.variantId)!, i.quantity));
    const subtotal = sum(items);

    const deliveryResult = input.delivery
      ? await resolveFee(tx, input.delivery.wilayaCode, input.delivery.deliveryType)
      : null;
    const deliveryFee = deliveryResult?.fee ?? null;

    return {
      items: items.map((l) => ({
        ...l,
        insufficientStock: l.availableQuantity < l.quantity,
      })),
      unavailableVariantIds,
      subtotal,
      delivery: input.delivery
        ? {
            ...input.delivery,
            wilayaNameFr: deliveryResult!.wilayaName,
            wilayaNameAr: deliveryResult!.wilayaNameAr,
          }
        : null,
      deliveryFee,
      total: deliveryFee === null ? null : subtotal.add(deliveryFee),
    };
  });
}

// ---------------------------------------------------------------------------
// Creation (transactional, idempotent — ARCHITECTURE §5, D-015, D-018)
// ---------------------------------------------------------------------------

const ORDER_NUMBER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const ORDER_NUMBER_LENGTH = 8;

function generateOrderNumber() {
  let suffix = '';
  for (let i = 0; i < ORDER_NUMBER_LENGTH; i++) {
    suffix += ORDER_NUMBER_ALPHABET[randomInt(ORDER_NUMBER_ALPHABET.length)];
  }
  return `ORO-${suffix}`;
}

export async function freeOrderNumber(tx: Tx) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateOrderNumber();
    const taken = await tx.order.findUnique({
      where: { orderNumber: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  throw new Error('Could not allocate an order number');
}

export function isUniqueViolation(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

async function findByClientRequestId(clientRequestId: string) {
  return prisma.order.findUnique({ where: { clientRequestId }, select: publicOrderSelect });
}

/**
 * Website order core: validates sellability and stock, prices every line from the database,
 * resolves the delivery fee, and writes the order, its item snapshots, and the initial status
 * history row in the caller's transaction. Every customer and delivery field is required here
 * (and by the `orders_website_delivery_check` constraint), except the address, which is optional
 * for home delivery and absent for stop desk (D-051); only boutique sales may omit them (D-034).
 */
async function createWebsiteOrderRecord(tx: Tx, input: CreateOrderInput) {
  const { fullName, phone, communeCode, address } = input.customer;
  const commune = input.delivery ? findCommune(input.delivery.wilayaCode, communeCode) : null;
  if (!fullName || !phone || !commune || !input.delivery?.wilayaCode) {
    throw AppError.badRequest('Website orders require the customer and delivery details');
  }
  // The address is optional for home delivery; a stop-desk parcel is collected, so none is kept (D-051).
  if (input.delivery.deliveryType !== 'HOME' && address !== null) {
    throw AppError.badRequest('A stop-desk order has no address');
  }
  const sellable = await loadSellable(tx, input.items);
  const unavailable = input.items.filter((i) => !sellable.has(i.variantId)).map((i) => i.variantId);
  if (unavailable.length) {
    throw new AppError(
      409,
      'ITEMS_UNAVAILABLE',
      'Some items are no longer available',
      unavailable.map((variantId) => ({ variantId })),
    );
  }

  const lines = input.items.map((i) => priceLine(sellable.get(i.variantId)!, i.quantity));
  const short = lines.filter((l) => l.availableQuantity < l.quantity);
  if (short.length) {
    throw new AppError(
      409,
      'INSUFFICIENT_STOCK',
      'Some items exceed the available stock',
      short.map((l) => ({ variantId: l.variantId, availableQuantity: l.availableQuantity })),
    );
  }

  const { fee, wilayaName } = await resolveFee(
    tx,
    input.delivery.wilayaCode,
    input.delivery.deliveryType,
  );
  const subtotal = sum(lines);
  const total = subtotal.add(fee);
  const orderNumber = await freeOrderNumber(tx);

  return tx.order.create({
    data: {
      orderNumber,
      clientRequestId: input.clientRequestId,
      source: 'WEBSITE',
      status: 'PENDING',
      paymentMethod: 'COD',
      customerName: input.customer.fullName,
      customerPhone: input.customer.phone,
      wilayaCode: input.delivery.wilayaCode,
      wilayaName,
      // The French name as the snapshot, like wilayaName; the code links it to the reference list.
      commune: commune.nameFr,
      communeCode: commune.code,
      address,
      customerNote: input.customer.note || null,
      deliveryType: input.delivery.deliveryType,
      subtotal,
      deliveryFee: fee,
      total,
      items: {
        create: lines.map((l) => ({
          productId: l.productId,
          variantId: l.variantId,
          productNameAr: l.productNameAr,
          productNameFr: l.productNameFr,
          variantNameAr: l.variantNameAr,
          variantNameFr: l.variantNameFr,
          sku: l.sku,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
        })),
      },
      statusHistory: {
        create: { fromStatus: null, toStatus: 'PENDING' },
      },
    },
    select: { id: true },
  });
}

/**
 * Creates a website COD order. Prices, delivery fee, and totals are computed from the database;
 * items must be sellable and in stock at submission time (stock is decremented later, on
 * confirmation — D-018). A repeated `clientRequestId` returns the order created the first time.
 */
export async function createWebsiteOrder(input: CreateOrderInput) {
  const existing = await findByClientRequestId(input.clientRequestId);
  if (existing) return { order: existing, created: false };

  try {
    const order = await prisma.$transaction(async (tx) => {
      const created = await createWebsiteOrderRecord(tx, input);
      return tx.order.findUniqueOrThrow({ where: { id: created.id }, select: publicOrderSelect });
    });
    return { order, created: true };
  } catch (err) {
    // Two identical submissions raced past the initial lookup: hand back the winner's order.
    if (isUniqueViolation(err)) {
      const winner = await findByClientRequestId(input.clientRequestId);
      if (winner) return { order: winner, created: false };
    }
    throw err;
  }
}

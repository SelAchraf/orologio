import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { normalizeBarcode } from '../../lib/barcode.js';
import { isUniqueViolation } from '../orders/orders.service.js';

type Tx = Prisma.TransactionClient;

/**
 * Serialises every write that creates or renames a scannable code (SKU or barcode), so the
 * cross-table rules of D-043 (no barcode equals another variant's SKU and the reverse) cannot be
 * broken by two concurrent saves. Admin writes only; the lock is held until the transaction ends.
 */
const CODES_LOCK_KEY = 7_040_001;

export async function lockCodes(tx: Tx) {
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${CODES_LOCK_KEY})`);
}

/** Who owns a code: named in 409 responses so the admin knows where the code already is. */
export interface CodeOwner {
  sku: string;
  productNameFr: string;
  productNameAr: string;
}

const ownerSelect = {
  sku: true,
  product: { select: { nameFr: true, nameAr: true } },
} satisfies Prisma.ProductVariantSelect;

function toOwner(v: Prisma.ProductVariantGetPayload<{ select: typeof ownerSelect }>): CodeOwner {
  return { sku: v.sku, productNameFr: v.product.nameFr, productNameAr: v.product.nameAr };
}

export function barcodeInUse(code: string, owner: CodeOwner) {
  return new AppError(409, 'BARCODE_IN_USE', `Barcode "${code}" is already in use`, owner);
}

/** Normalizes one raw code or throws 400 INVALID_BARCODE with the rejection reason. */
export function normalizeOrThrow(raw: string) {
  const result = normalizeBarcode(raw);
  if (!result.ok) {
    throw new AppError(400, 'INVALID_BARCODE', 'Invalid barcode', {
      reason: result.reason,
      input: raw.slice(0, 64),
    });
  }
  return result.code;
}

/** Normalizes a request's codes; refuses invalid ones and duplicates (after normalization). */
export function normalizeList(raw: string[]) {
  const codes = raw.map(normalizeOrThrow);
  const duplicate = codes.find((c, i) => codes.indexOf(c) !== i);
  if (duplicate) {
    throw AppError.badRequest('Duplicate barcodes in request', [
      { path: 'barcodes', message: `Duplicate barcode: ${duplicate}` },
    ]);
  }
  return codes;
}

/**
 * SKUs a scan of `code` would also match: the code itself, and the 12-digit UPC-A form of a
 * padded EAN-13 (a scanner may send either).
 */
function skuFormsOf(code: string) {
  return code.length === 13 && /^0[0-9]{12}$/.test(code) ? [code, code.slice(1)] : [code];
}

/**
 * Refuses codes already used as a barcode (by any variant) or as the SKU of a variant other than
 * `variantId` (undefined for variants being created). Call after `lockCodes`.
 */
export async function assertBarcodesFree(tx: Tx, codes: string[], variantId?: string) {
  if (codes.length === 0) return;
  const taken = await tx.variantBarcode.findFirst({
    where: { code: { in: codes } },
    select: { code: true, variant: { select: ownerSelect } },
  });
  if (taken) throw barcodeInUse(taken.code, toOwner(taken.variant));

  for (const code of codes) {
    const skuOwner = await tx.productVariant.findFirst({
      where: {
        OR: skuFormsOf(code).map((sku) => ({ sku: { equals: sku, mode: 'insensitive' as const } })),
        ...(variantId ? { NOT: { id: variantId } } : {}),
      },
      select: ownerSelect,
    });
    if (skuOwner) throw barcodeInUse(code, toOwner(skuOwner));
  }
}

/**
 * The reverse rule, used by the SKU checks: refuses a SKU that equals (as typed, or once
 * normalized) a barcode of another variant. Call after `lockCodes`.
 */
export async function assertSkusNotBarcodes(tx: Tx, skus: string[], excludeVariantId?: string) {
  const forms = new Set<string>();
  for (const sku of skus) {
    forms.add(sku.toUpperCase());
    const normalized = normalizeBarcode(sku);
    if (normalized.ok) forms.add(normalized.code);
  }
  if (forms.size === 0) return;
  const clash = await tx.variantBarcode.findFirst({
    where: {
      code: { in: [...forms] },
      ...(excludeVariantId ? { NOT: { variantId: excludeVariantId } } : {}),
    },
    select: { code: true, variant: { select: ownerSelect } },
  });
  if (clash) {
    throw AppError.conflict(
      `SKU "${clash.code}" is already a barcode of another variant`,
      toOwner(clash.variant),
    );
  }
}

/** After a unique violation on `variant_barcodes.code`: the 409 naming the winner. */
export async function conflictFor(code: string) {
  const owner = await prisma.variantBarcode.findUnique({
    where: { code },
    select: { variant: { select: ownerSelect } },
  });
  return owner
    ? barcodeInUse(code, toOwner(owner.variant))
    : AppError.conflict(`Barcode "${code}" is already in use`);
}

const barcodeSelect = { id: true, code: true, createdAt: true } as const;

export async function addBarcode(
  productId: string,
  variantId: string,
  raw: string,
  actorId: string,
) {
  const code = normalizeOrThrow(raw);
  try {
    return await prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findFirst({
        where: { id: variantId, productId },
        select: { id: true },
      });
      if (!variant) throw AppError.notFound('Variant not found');
      await lockCodes(tx);
      await assertBarcodesFree(tx, [code], variantId);
      return tx.variantBarcode.create({
        data: { variantId, code, createdById: actorId },
        select: barcodeSelect,
      });
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw await conflictFor(code);
    throw err;
  }
}

export async function removeBarcode(productId: string, variantId: string, barcodeId: string) {
  const { count } = await prisma.variantBarcode.deleteMany({
    where: { id: barcodeId, variantId, variant: { productId } },
  });
  if (count === 0) throw AppError.notFound('Barcode not found');
}

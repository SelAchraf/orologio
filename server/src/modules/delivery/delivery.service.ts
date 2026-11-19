import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { decimal } from '../../lib/money.js';
import { findWilaya, WILAYAS } from '../../lib/wilayas.js';
import type { DeliveryType, UpsertRateInput } from './delivery.schemas.js';

const rateSelect = {
  wilayaCode: true,
  nameAr: true,
  nameFr: true,
  homeFee: true,
  stopDeskFee: true,
  isActive: true,
  updatedAt: true,
} satisfies Prisma.DeliveryRateSelect;

const publicRateSelect = {
  wilayaCode: true,
  nameAr: true,
  nameFr: true,
  homeFee: true,
  stopDeskFee: true,
} satisfies Prisma.DeliveryRateSelect;

export type DeliveryRateRow = Prisma.DeliveryRateGetPayload<{ select: typeof rateSelect }>;

/** Active rates only, in wilaya-code order. Used by checkout for the wilaya selector. */
export async function listPublic() {
  return prisma.deliveryRate.findMany({
    where: { isActive: true },
    select: publicRateSelect,
    orderBy: { wilayaCode: 'asc' },
  });
}

/** All 69 wilayas with their configured rate (or null), so the admin sees what is still missing. */
export async function listAdmin() {
  const rates = await prisma.deliveryRate.findMany({ select: rateSelect });
  const byCode = new Map(rates.map((r) => [r.wilayaCode, r]));
  return WILAYAS.map((w) => ({ ...w, rate: byCode.get(w.code) ?? null }));
}

export async function upsert(wilayaCode: number, input: UpsertRateInput) {
  const wilaya = findWilaya(wilayaCode);
  if (!wilaya) throw AppError.notFound('Unknown wilaya');
  const data = {
    homeFee: decimal(input.homeFee),
    stopDeskFee: input.stopDeskFee === null ? null : decimal(input.stopDeskFee),
    isActive: input.isActive,
  };
  return prisma.deliveryRate.upsert({
    where: { wilayaCode },
    create: { wilayaCode, nameAr: wilaya.nameAr, nameFr: wilaya.nameFr, ...data },
    update: data,
    select: rateSelect,
  });
}

export async function remove(wilayaCode: number) {
  const existing = await prisma.deliveryRate.findUnique({ where: { wilayaCode } });
  if (!existing) throw AppError.notFound('No rate configured for this wilaya');
  await prisma.deliveryRate.delete({ where: { wilayaCode } });
}

/**
 * Resolves the delivery fee for a wilaya and delivery type, or fails with a 400 that points at
 * the offending field. Used by order quotes and creation (D-019).
 */
export async function resolveFee(
  tx: Prisma.TransactionClient,
  wilayaCode: number,
  deliveryType: DeliveryType,
) {
  const rate = await tx.deliveryRate.findUnique({
    where: { wilayaCode },
    select: { ...publicRateSelect, isActive: true },
  });
  if (!rate || !rate.isActive) {
    throw AppError.badRequest('Delivery is not available for this wilaya', [
      { path: 'wilayaCode', message: 'Delivery is not available for this wilaya' },
    ]);
  }
  if (deliveryType === 'STOP_DESK' && rate.stopDeskFee === null) {
    throw AppError.badRequest('Stop-desk delivery is not available for this wilaya', [
      { path: 'deliveryType', message: 'Stop-desk delivery is not available for this wilaya' },
    ]);
  }
  const fee = deliveryType === 'HOME' ? rate.homeFee : rate.stopDeskFee!;
  return { fee, wilayaName: rate.nameFr, wilayaNameAr: rate.nameAr };
}

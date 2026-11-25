import { prisma } from '../lib/prisma.js';

/**
 * Lets a test suite use real wilaya codes as fixtures without losing the shop's configured fees:
 * call it before the suite touches the rates, and await the returned function at the very end.
 * The tests run against the development database, so deleting these rows outright used to wipe
 * the owner's fees for those wilayas on every `pnpm test`.
 */
export async function borrowDeliveryRates(codes: number[]): Promise<() => Promise<void>> {
  const saved = await prisma.deliveryRate.findMany({ where: { wilayaCode: { in: codes } } });
  return async () => {
    await prisma.deliveryRate.deleteMany({ where: { wilayaCode: { in: codes } } });
    if (saved.length) await prisma.deliveryRate.createMany({ data: saved });
  };
}

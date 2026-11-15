import { prisma } from '../../lib/prisma.js';

const publicSelect = {
  storeNameAr: true,
  storeNameFr: true,
  whatsappNumber: true,
  contactPhone: true,
  contactEmail: true,
  addressAr: true,
  addressFr: true,
  instagramUrl: true,
  facebookUrl: true,
  tiktokUrl: true,
} as const;

/** Public store settings. The single row is created with defaults on first read. */
export async function getPublic() {
  return prisma.storeSetting.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
    select: publicSelect,
  });
}

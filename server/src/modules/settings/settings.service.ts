import { prisma } from '../../lib/prisma.js';
import type { UpdateSettingsInput } from './settings.schemas.js';

const publicSelect = {
  storeNameAr: true,
  storeNameFr: true,
  whatsappNumber: true,
  contactPhone: true,
  contactEmail: true,
  addressAr: true,
  addressFr: true,
  addressMapsUrl: true,
  instagramUrl: true,
  facebookUrl: true,
  tiktokUrl: true,
} as const;

const adminSelect = { ...publicSelect, updatedAt: true } as const;

/** Public store settings. The single row is created with defaults on first read. */
export async function getPublic() {
  return prisma.storeSetting.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
    select: publicSelect,
  });
}

export async function getAdmin() {
  return prisma.storeSetting.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
    select: adminSelect,
  });
}

export async function update(input: UpdateSettingsInput) {
  return prisma.storeSetting.upsert({
    where: { id: 1 },
    create: { id: 1, ...input },
    update: input,
    select: adminSelect,
  });
}

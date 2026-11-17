import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { logger } from '../../lib/logger.js';
import * as cloudinary from '../../lib/cloudinary.js';
import type { CreateBrandInput, UpdateBrandInput } from './brands.schemas.js';

const adminSelect = {
  id: true,
  slug: true,
  name: true,
  imageUrl: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { products: true } },
} as const;

const publicSelect = { id: true, slug: true, name: true, imageUrl: true } as const;

/** Cloudinary subfolder for brand logos, beside the product images. */
const BRAND_FOLDER = 'brands';

export function listAdmin() {
  return prisma.brand.findMany({ select: adminSelect, orderBy: { name: 'asc' } });
}

export function listPublic() {
  return prisma.brand.findMany({
    where: { isActive: true },
    select: publicSelect,
    orderBy: { name: 'asc' },
  });
}

export async function create(input: CreateBrandInput) {
  const slug = input.slug ?? slugify(input.name);
  if (!slug) throw AppError.badRequest('Could not derive a slug; provide one explicitly');
  const clash = await prisma.brand.findFirst({
    where: { OR: [{ slug }, { name: input.name }] },
    select: { id: true },
  });
  if (clash) throw AppError.conflict('A brand with the same name or slug already exists');
  return prisma.brand.create({ data: { ...input, slug }, select: adminSelect });
}

export async function update(id: string, input: UpdateBrandInput) {
  const existing = await prisma.brand.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw AppError.notFound('Brand not found');
  if (input.slug || input.name) {
    const clash = await prisma.brand.findFirst({
      where: {
        NOT: { id },
        OR: [
          ...(input.slug ? [{ slug: input.slug }] : []),
          ...(input.name ? [{ name: input.name }] : []),
        ],
      },
      select: { id: true },
    });
    if (clash) throw AppError.conflict('A brand with the same name or slug already exists');
  }
  return prisma.brand.update({ where: { id }, data: input, select: adminSelect });
}

export async function remove(id: string) {
  const existing = await prisma.brand.findUnique({
    where: { id },
    select: { _count: { select: { products: true } } },
  });
  if (!existing) throw AppError.notFound('Brand not found');
  if (existing._count.products > 0) {
    throw AppError.conflict('Brand has products; reassign them or deactivate the brand instead');
  }
  const deleted = await prisma.brand.delete({ where: { id }, select: { imagePublicId: true } });
  if (deleted.imagePublicId) await discardImage(deleted.imagePublicId);
}

function ensureUploadsEnabled() {
  if (!cloudinary.isConfigured()) {
    throw AppError.serviceUnavailable('Image uploads are not configured');
  }
}

/**
 * Removes a file that is no longer referenced. The database change has already succeeded, so a
 * failure here is logged for clean-up instead of failing the admin's request.
 */
async function discardImage(publicId: string) {
  try {
    await cloudinary.deleteImage(publicId);
  } catch (err) {
    logger.warn({ err, publicId }, 'Could not delete a replaced or removed brand image');
  }
}

/** Uploads a logo and points the brand at it; the previous file, if any, is deleted afterwards. */
export async function setImage(id: string, file: Buffer) {
  ensureUploadsEnabled();
  const existing = await prisma.brand.findUnique({
    where: { id },
    select: { imagePublicId: true },
  });
  if (!existing) throw AppError.notFound('Brand not found');

  const uploaded = await cloudinary.uploadImage(file, BRAND_FOLDER);
  const brand = await prisma.brand.update({
    where: { id },
    data: { imageUrl: uploaded.url, imagePublicId: uploaded.publicId },
    select: adminSelect,
  });
  if (existing.imagePublicId) await discardImage(existing.imagePublicId);
  return brand;
}

/** Clears the logo and deletes its file. Removing a logo that is not there is not an error. */
export async function removeImage(id: string) {
  const existing = await prisma.brand.findUnique({
    where: { id },
    select: { imagePublicId: true },
  });
  if (!existing) throw AppError.notFound('Brand not found');

  const brand = await prisma.brand.update({
    where: { id },
    data: { imageUrl: null, imagePublicId: null },
    select: adminSelect,
  });
  if (existing.imagePublicId) await discardImage(existing.imagePublicId);
  return brand;
}

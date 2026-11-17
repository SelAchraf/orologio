import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { logger } from '../../lib/logger.js';
import * as cloudinary from '../../lib/cloudinary.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './categories.schemas.js';

const adminSelect = {
  id: true,
  slug: true,
  nameAr: true,
  nameFr: true,
  descriptionAr: true,
  descriptionFr: true,
  imageUrl: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { products: true } },
} as const;

const publicSelect = {
  id: true,
  slug: true,
  nameAr: true,
  nameFr: true,
  descriptionAr: true,
  descriptionFr: true,
  imageUrl: true,
  sortOrder: true,
} as const;

async function resolveSlug(preferred: string | undefined, nameFr: string, excludeId?: string) {
  const base = preferred ?? slugify(nameFr);
  if (!base) throw AppError.badRequest('Could not derive a slug; provide one explicitly');

  const taken = await prisma.category.findFirst({
    where: { slug: base, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    select: { id: true },
  });
  if (!taken) return base;
  if (preferred) throw AppError.conflict(`Slug "${preferred}" is already in use`);

  // Auto-derived slug collides: append a numeric suffix.
  for (let i = 2; i < 100; i++) {
    const candidate = `${base}-${i}`;
    const exists = await prisma.category.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  throw AppError.conflict('Could not find a free slug');
}

export function listAdmin() {
  return prisma.category.findMany({
    select: adminSelect,
    orderBy: [{ sortOrder: 'asc' }, { nameFr: 'asc' }],
  });
}

/** Active categories in display order, each with its number of published products. */
export async function listPublic() {
  const rows = await prisma.category.findMany({
    where: { isActive: true },
    select: {
      ...publicSelect,
      _count: { select: { products: { where: { product: { isPublished: true } } } } },
    },
    orderBy: [{ sortOrder: 'asc' }, { nameFr: 'asc' }],
  });
  return rows.map(({ _count, ...category }) => ({ ...category, productCount: _count.products }));
}

export async function getAdmin(id: string) {
  const category = await prisma.category.findUnique({ where: { id }, select: adminSelect });
  if (!category) throw AppError.notFound('Category not found');
  return category;
}

export async function create(input: CreateCategoryInput) {
  const slug = await resolveSlug(input.slug, input.nameFr);
  return prisma.category.create({ data: { ...input, slug }, select: adminSelect });
}

export async function update(id: string, input: UpdateCategoryInput) {
  const existing = await prisma.category.findUnique({
    where: { id },
    select: { id: true, nameFr: true },
  });
  if (!existing) throw AppError.notFound('Category not found');

  const slug = input.slug ? await resolveSlug(input.slug, existing.nameFr, id) : undefined;
  return prisma.category.update({
    where: { id },
    data: { ...input, ...(slug ? { slug } : {}) },
    select: adminSelect,
  });
}

/** Deletes a category that has no products. Categories with products should be deactivated instead. */
export async function remove(id: string) {
  const existing = await prisma.category.findUnique({
    where: { id },
    select: { _count: { select: { products: true } } },
  });
  if (!existing) throw AppError.notFound('Category not found');
  if (existing._count.products > 0) {
    throw AppError.conflict(
      'Category has products; remove them from it or deactivate the category instead',
    );
  }
  const deleted = await prisma.category.delete({ where: { id }, select: { imagePublicId: true } });
  if (deleted.imagePublicId) await discardImage(deleted.imagePublicId);
}

// ---------------------------------------------------------------------------
// Image: one picture per category, shown on the home Collections cards (same pipeline as D-026)
// ---------------------------------------------------------------------------

const CATEGORY_FOLDER = 'categories';

function ensureUploadsEnabled() {
  if (!cloudinary.isConfigured()) {
    throw AppError.serviceUnavailable('Image uploads are not configured');
  }
}

/** Deletes a file no longer referenced; the database change already succeeded, so failures are only logged. */
async function discardImage(publicId: string) {
  try {
    await cloudinary.deleteImage(publicId);
  } catch (err) {
    logger.warn({ err, publicId }, 'Could not delete a replaced or removed category image');
  }
}

/** Uploads the category image and points the category at it; the previous file is deleted afterwards. */
export async function setImage(id: string, file: Buffer) {
  ensureUploadsEnabled();
  const existing = await prisma.category.findUnique({
    where: { id },
    select: { imagePublicId: true },
  });
  if (!existing) throw AppError.notFound('Category not found');

  const uploaded = await cloudinary.uploadImage(file, CATEGORY_FOLDER);
  const category = await prisma.category.update({
    where: { id },
    data: { imageUrl: uploaded.url, imagePublicId: uploaded.publicId },
    select: adminSelect,
  });
  if (existing.imagePublicId) await discardImage(existing.imagePublicId);
  return category;
}

export async function removeImage(id: string) {
  const existing = await prisma.category.findUnique({
    where: { id },
    select: { imagePublicId: true },
  });
  if (!existing) throw AppError.notFound('Category not found');

  const category = await prisma.category.update({
    where: { id },
    data: { imageUrl: null, imagePublicId: null },
    select: adminSelect,
  });
  if (existing.imagePublicId) await discardImage(existing.imagePublicId);
  return category;
}

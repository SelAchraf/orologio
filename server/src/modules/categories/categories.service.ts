import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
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

export function listPublic() {
  return prisma.category.findMany({
    where: { isActive: true },
    select: publicSelect,
    orderBy: [{ sortOrder: 'asc' }, { nameFr: 'asc' }],
  });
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
  await prisma.category.delete({ where: { id } });
}

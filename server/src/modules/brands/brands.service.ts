import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import type { CreateBrandInput, UpdateBrandInput } from './brands.schemas.js';

const adminSelect = {
  id: true,
  slug: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { products: true } },
} as const;

const publicSelect = { id: true, slug: true, name: true } as const;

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
  await prisma.brand.delete({ where: { id } });
}

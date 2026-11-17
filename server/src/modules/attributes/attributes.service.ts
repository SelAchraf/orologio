import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { publicProductWhere } from '../products/products.service.js';
import type { PublicProductFilters } from '../products/products.schemas.js';
import { resolveAttributeFilters } from './attribute-filters.js';
import {
  RESERVED_FILTER_KEYS,
  type AttributeFilters,
  type CreateAttributeInput,
  type CreateValueInput,
  type UpdateAttributeInput,
  type UpdateValueInput,
} from './attributes.schemas.js';

const valueSelect = {
  id: true,
  slug: true,
  label: true,
  labelAr: true,
  sortOrder: true,
} satisfies Prisma.AttributeValueSelect;

const valueOrder: Prisma.AttributeValueOrderByWithRelationInput[] = [
  { sortOrder: 'asc' },
  { label: 'asc' },
];
const attributeOrder: Prisma.AttributeOrderByWithRelationInput[] = [
  { sortOrder: 'asc' },
  { name: 'asc' },
];

const adminSelect = {
  id: true,
  slug: true,
  name: true,
  nameAr: true,
  allowMultiple: true,
  sortOrder: true,
  updatedAt: true,
  values: {
    select: { ...valueSelect, _count: { select: { products: true } } },
    orderBy: valueOrder,
  },
} satisfies Prisma.AttributeSelect;

/** Slug from the French text; a derived slug that is reserved or taken gets a numeric suffix. */
async function freeSlug(
  preferred: string | undefined,
  text: string,
  isTaken: (slug: string) => Promise<boolean>,
  reserved: (slug: string) => boolean = () => false,
) {
  const base = preferred ?? slugify(text).slice(0, 60).replace(/-+$/, '');
  if (!base) throw AppError.badRequest('Could not derive a slug; provide one explicitly');
  if (!reserved(base) && !(await isTaken(base))) return base;
  if (preferred) throw AppError.conflict(`Slug "${preferred}" is already in use`);
  for (let i = 2; i < 100; i++) {
    const candidate = `${base}-${i}`;
    if (!reserved(candidate) && !(await isTaken(candidate))) return candidate;
  }
  throw AppError.conflict('Could not find a free slug');
}

function attributeSlug(preferred: string | undefined, name: string, excludeId?: string) {
  return freeSlug(
    preferred,
    name,
    async (slug) =>
      Boolean(
        await prisma.attribute.findFirst({
          where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
          select: { id: true },
        }),
      ),
    (slug) => RESERVED_FILTER_KEYS.has(slug),
  );
}

function valueSlug(
  attributeId: string,
  preferred: string | undefined,
  label: string,
  excludeId?: string,
) {
  return freeSlug(preferred, label, async (slug) =>
    Boolean(
      await prisma.attributeValue.findFirst({
        where: { attributeId, slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
        select: { id: true },
      }),
    ),
  );
}

async function getAttributeOr404(id: string) {
  const attribute = await prisma.attribute.findUnique({ where: { id }, select: adminSelect });
  if (!attribute) throw AppError.notFound('Attribute not found');
  return attribute;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export function listAdmin() {
  return prisma.attribute.findMany({ select: adminSelect, orderBy: attributeOrder });
}

export function getAdmin(id: string) {
  return getAttributeOr404(id);
}

export async function create(input: CreateAttributeInput) {
  const slug = await attributeSlug(input.slug, input.name);
  return prisma.attribute.create({ data: { ...input, slug }, select: adminSelect });
}

export async function update(id: string, input: UpdateAttributeInput) {
  const existing = await getAttributeOr404(id);
  const slug = input.slug ? await attributeSlug(input.slug, existing.name, id) : undefined;

  // Turning multi-select off must not leave products holding several values of this attribute.
  if (input.allowMultiple === false && existing.allowMultiple) {
    const crowded = await prisma.productAttributeValue.groupBy({
      by: ['productId'],
      where: { attributeValue: { attributeId: id } },
      having: { productId: { _count: { gt: 1 } } },
      orderBy: { productId: 'asc' },
    });
    if (crowded.length) {
      throw AppError.conflict(
        'Some products have several values of this attribute; keep one value per product first',
      );
    }
  }

  return prisma.attribute.update({
    where: { id },
    data: { ...input, ...(slug ? { slug } : {}) },
    select: adminSelect,
  });
}

/** Deletes an attribute whose values are on no product; otherwise the products must be updated first. */
export async function remove(id: string) {
  await getAttributeOr404(id);
  const used = await prisma.productAttributeValue.count({
    where: { attributeValue: { attributeId: id } },
  });
  if (used > 0) {
    throw AppError.conflict('Attribute is used by products; remove its values from them first');
  }
  await prisma.attribute.delete({ where: { id } });
}

export async function addValue(attributeId: string, input: CreateValueInput) {
  await getAttributeOr404(attributeId);
  const slug = await valueSlug(attributeId, input.slug, input.label);
  await prisma.attributeValue.create({ data: { ...input, slug, attributeId } });
  return getAttributeOr404(attributeId);
}

async function getValueOr404(attributeId: string, valueId: string) {
  const value = await prisma.attributeValue.findFirst({
    where: { id: valueId, attributeId },
    select: { id: true, label: true, _count: { select: { products: true } } },
  });
  if (!value) throw AppError.notFound('Attribute value not found');
  return value;
}

export async function updateValue(attributeId: string, valueId: string, input: UpdateValueInput) {
  const value = await getValueOr404(attributeId, valueId);
  const slug = input.slug
    ? await valueSlug(attributeId, input.slug, value.label, valueId)
    : undefined;
  await prisma.attributeValue.update({
    where: { id: valueId },
    data: { ...input, ...(slug ? { slug } : {}) },
  });
  return getAttributeOr404(attributeId);
}

export async function removeValue(attributeId: string, valueId: string) {
  const value = await getValueOr404(attributeId, valueId);
  if (value._count.products > 0) {
    throw AppError.conflict('Value is used by products; remove it from them first');
  }
  await prisma.attributeValue.delete({ where: { id: valueId } });
  return getAttributeOr404(attributeId);
}

// ---------------------------------------------------------------------------
// Public: attributes with product counts for the current catalog filter
// ---------------------------------------------------------------------------

/**
 * Every attribute and value with the number of published products that would match if the value
 * were selected. Each attribute's counts apply all filters except its own (OR within an attribute),
 * so selecting "men" does not hide "women" from the Gender group.
 */
export async function listWithCounts(query: PublicProductFilters, filters: AttributeFilters) {
  const [attributes, resolved] = await Promise.all([
    prisma.attribute.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        nameAr: true,
        allowMultiple: true,
        sortOrder: true,
        values: { select: valueSelect, orderBy: valueOrder },
      },
      orderBy: attributeOrder,
    }),
    resolveAttributeFilters(filters),
  ]);

  // One grouped count per attribute; the primary key makes each row a distinct product.
  const counts = await Promise.all(
    attributes.map((attribute) =>
      prisma.productAttributeValue.groupBy({
        by: ['attributeValueId'],
        where: {
          attributeValue: { attributeId: attribute.id },
          product: publicProductWhere(query, resolved, attribute.id),
        },
        _count: { productId: true },
        orderBy: { attributeValueId: 'asc' },
      }),
    ),
  );

  return attributes.map((attribute, i) => {
    const byValue = new Map(counts[i]!.map((c) => [c.attributeValueId, c._count.productId]));
    return {
      ...attribute,
      values: attribute.values.map((v) => ({ ...v, count: byValue.get(v.id) ?? 0 })),
    };
  });
}

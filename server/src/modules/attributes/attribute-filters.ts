import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import type { AttributeFilters } from './attributes.schemas.js';

/** A filter whose attribute exists: the attribute id and the requested value slugs. */
export interface ResolvedAttributeFilter {
  attributeId: string;
  slug: string;
  values: string[];
}

/** Keeps only filters naming an existing attribute, so stray query keys never empty the catalog. */
export async function resolveAttributeFilters(
  filters: AttributeFilters,
): Promise<ResolvedAttributeFilter[]> {
  const slugs = Object.keys(filters);
  if (slugs.length === 0) return [];
  const attributes = await prisma.attribute.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, slug: true },
  });
  return attributes.map((a) => ({ attributeId: a.id, slug: a.slug, values: filters[a.slug]! }));
}

/**
 * Product conditions for the resolved filters: a product matches an attribute when it carries any
 * of the selected values (OR), and must match every filtered attribute (AND). `excludeAttributeId`
 * leaves one attribute out, which is how that attribute's facet counts are computed.
 */
export function attributeConditions(
  filters: ResolvedAttributeFilter[],
  excludeAttributeId?: string,
): Prisma.ProductWhereInput[] {
  return filters
    .filter((f) => f.attributeId !== excludeAttributeId)
    .map((f) => ({
      attributeValues: {
        some: { attributeValue: { attributeId: f.attributeId, slug: { in: f.values } } },
      },
    }));
}

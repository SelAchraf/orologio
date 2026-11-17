/**
 * Upserts the watch categories from prisma/seeds/categories.json (source: docs/catalog/categories.md).
 * Idempotent: matches on slug, creates missing categories and updates names, descriptions, order and
 * active flag of existing ones. Images are left alone. Categories absent from the file are never
 * changed or deleted; they are listed with their product count so the owner can decide.
 * Run: pnpm --filter server db:seed:categories
 */
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { prisma } from '../src/lib/prisma.js';
import { SLUG_PATTERN } from '../src/lib/slug.js';

const seedSchema = z
  .array(
    z.object({
      slug: z.string().regex(SLUG_PATTERN).max(80),
      nameFr: z.string().trim().min(1).max(120),
      nameAr: z.string().trim().min(1).max(120),
      descriptionFr: z.string().trim().max(2000),
      descriptionAr: z.string().trim().max(2000),
      sortOrder: z.number().int().min(0).max(10_000),
      isActive: z.boolean(),
    }),
  )
  .refine((rows) => new Set(rows.map((r) => r.slug)).size === rows.length, 'Duplicate slugs');

const file = new URL('./seeds/categories.json', import.meta.url);
const categories = seedSchema.parse(JSON.parse(await readFile(file, 'utf8')));

const existing = new Set(
  (await prisma.category.findMany({ select: { slug: true } })).map((c) => c.slug),
);

await prisma.$transaction(
  categories.map(({ slug, ...data }) =>
    prisma.category.upsert({ where: { slug }, create: { slug, ...data }, update: data }),
  ),
);

const created = categories.filter((c) => !existing.has(c.slug)).length;
console.log(
  `Categories: ${created} created, ${categories.length - created} updated ` +
    `(${categories.filter((c) => c.isActive).length} active, ${categories.filter((c) => !c.isActive).length} inactive).`,
);

const others = await prisma.category.findMany({
  where: { slug: { notIn: categories.map((c) => c.slug) } },
  select: { slug: true, nameFr: true, isActive: true, _count: { select: { products: true } } },
  orderBy: { sortOrder: 'asc' },
});
if (others.length === 0) {
  console.log('No other categories in the database.');
} else {
  console.log('Categories not in the seed file (left unchanged):');
  for (const c of others) {
    console.log(
      `- ${c.slug} (${c.nameFr}${c.isActive ? '' : ', inactive'}): ${c._count.products} product(s)`,
    );
  }
}

await prisma.$disconnect();

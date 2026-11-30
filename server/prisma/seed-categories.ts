/**
 * Upserts the watch categories from prisma/seeds/categories.json (source: docs/catalog/categories.md)
 * and gives each one its picture from client/public/categories/.
 *
 * - Text: idempotent, matched on slug; creates missing categories and updates names, descriptions,
 *   order and active flag of existing ones. Categories absent from the file are never changed or
 *   deleted; they are listed with their product count so the owner can decide.
 * - Images: the optional "image" field names a file in client/public/categories/ (an explicit
 *   mapping; file names do not always match the slugs). Every listed file must exist and pass the
 *   admin upload rules (≤ 5 MB, content sniffed as JPEG, PNG, WebP or AVIF; D-012, D-026), checked
 *   before anything is written. It is uploaded to Cloudinary under <CLOUDINARY_FOLDER>/categories/
 *   with the fixed public id "seed-<slug>", which is how a rerun recognises an image that is already
 *   there; it is never uploaded twice. imageUrl and imagePublicId are then written to the category.
 * - An image the owner set in the admin (any other public id) is kept. --force-images replaces it
 *   with the seed image and deletes the owner's file from Cloudinary afterwards, as the admin does.
 *   A category with no image at all gets the seed image, even if the owner removed it earlier.
 * - Without Cloudinary credentials the text is still upserted and images are skipped with a warning;
 *   local /categories/... URLs are never stored.
 * - If writing a category fails after its image was uploaded in this run, that asset is deleted again
 *   and the script stops.
 *
 * Image handling is shared with the brand seed (prisma/lib/seed-images.ts).
 *
 * Run: pnpm --filter server db:seed:categories [-- --force-images]
 */
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { prisma } from '../src/lib/prisma.js';
import { SLUG_PATTERN } from '../src/lib/slug.js';
import {
  fail,
  imageFileSchema,
  readSeedImages,
  seedImages,
  type SeedImageConfig,
} from './lib/seed-images.js';

const SEED_FILE = new URL('./seeds/categories.json', import.meta.url);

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
      /** File name in client/public/categories/; no seed image when absent. */
      image: imageFileSchema.optional(),
    }),
  )
  .refine((rows) => new Set(rows.map((r) => r.slug)).size === rows.length, 'Duplicate slugs');

type SeedCategory = z.output<typeof seedSchema>[number];

const IMAGES: SeedImageConfig = {
  dir: 'categories',
  /** Same Cloudinary folder as the admin category image (categories.service CATEGORY_FOLDER). */
  folder: 'categories',
  word: 'image',
  noun: ['category', 'categories'],
  find: (slug) =>
    prisma.category.findUniqueOrThrow({
      where: { slug },
      select: { id: true, imageUrl: true, imagePublicId: true },
    }),
  save: async (id, previous, image) =>
    (await prisma.category.updateMany({ where: { id, imagePublicId: previous }, data: image }))
      .count,
};

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

async function upsertText(categories: SeedCategory[]) {
  const existing = new Set(
    (await prisma.category.findMany({ select: { slug: true } })).map((c) => c.slug),
  );

  await prisma.$transaction(
    categories.map(({ slug, image: _image, ...data }) =>
      prisma.category.upsert({ where: { slug }, create: { slug, ...data }, update: data }),
    ),
  );

  const created = categories.filter((c) => !existing.has(c.slug)).length;
  console.log(
    `Categories: ${created} created, ${categories.length - created} updated ` +
      `(${categories.filter((c) => c.isActive).length} active, ${categories.filter((c) => !c.isActive).length} inactive).`,
  );
}

// ---------------------------------------------------------------------------
// Categories not in the file
// ---------------------------------------------------------------------------

async function listOthers(categories: SeedCategory[]) {
  const others = await prisma.category.findMany({
    where: { slug: { notIn: categories.map((c) => c.slug) } },
    select: { slug: true, nameFr: true, isActive: true, _count: { select: { products: true } } },
    orderBy: { sortOrder: 'asc' },
  });
  if (others.length === 0) {
    console.log('No other categories in the database.');
    return;
  }
  console.log('Categories not in the seed file (left unchanged):');
  for (const c of others) {
    console.log(
      `- ${c.slug} (${c.nameFr}${c.isActive ? '' : ', inactive'}): ${c._count.products} product(s)`,
    );
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const unknownArgs = args.filter((a) => a !== '--force-images');
  if (unknownArgs.length) fail(`Unknown argument(s): ${unknownArgs.join(' ')}`);
  const force = args.includes('--force-images');

  const categories = seedSchema.parse(JSON.parse(await readFile(SEED_FILE, 'utf8')));
  const images = await readSeedImages(IMAGES, categories);

  await upsertText(categories);
  await seedImages(IMAGES, categories, images, force);
  await listOthers(categories);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

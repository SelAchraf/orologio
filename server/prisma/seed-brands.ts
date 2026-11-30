/**
 * Upserts the watch brands ("Marques") from prisma/seeds/brands.json (source: docs/catalog/marques.md)
 * and gives each one its logo from client/public/brands/.
 *
 * - Text: idempotent, matched on slug; creates missing brands and updates the name and active flag of
 *   existing ones. Slugs and names must be unique in the file. If another brand in the database
 *   already has a listed name under a different slug, the script stops before writing anything and
 *   names both, instead of failing on the unique constraint. Brands absent from the file are never
 *   changed or deleted; they are listed with their product count so the owner can decide.
 * - Logos: the optional "image" field names a file in client/public/brands/. Every listed file must
 *   exist and pass the admin upload rules (≤ 5 MB, content sniffed as JPEG, PNG, WebP or AVIF; D-012,
 *   D-026), checked before anything is written. It is uploaded to Cloudinary under
 *   <CLOUDINARY_FOLDER>/brands/ (the admin's BRAND_FOLDER) with the fixed public id "seed-<slug>",
 *   which is how a rerun recognises a logo that is already there; it is never uploaded twice.
 *   imageUrl and imagePublicId are then written to the brand.
 * - A logo the owner set in the admin (any other public id) is kept. --force-images replaces it with
 *   the seed logo and deletes the owner's file from Cloudinary afterwards, as the admin does.
 *   A brand with no logo at all gets the seed logo, even if the owner removed it earlier.
 * - Without Cloudinary credentials the brands are still upserted and logos are skipped with a
 *   warning; local /brands/... URLs are never stored.
 * - If writing a brand's logo fails after it was uploaded in this run, that asset is deleted again
 *   and the script stops.
 *
 * Logo handling is shared with the category seed (prisma/lib/seed-images.ts).
 *
 * Run: pnpm --filter server db:seed:brands [-- --force-images]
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

const SEED_FILE = new URL('./seeds/brands.json', import.meta.url);

/** Same rules as the admin brand form (brands.schemas.ts). */
const seedSchema = z
  .array(
    z.object({
      slug: z.string().regex(SLUG_PATTERN).max(80),
      name: z.string().trim().min(1).max(120),
      isActive: z.boolean(),
      /** File name in client/public/brands/; no seed logo when absent. */
      image: imageFileSchema.optional(),
    }),
  )
  .superRefine((rows, ctx) => {
    const dup = (values: string[]) => values.find((v, i) => values.indexOf(v) !== i);
    const checks = { slug: dup(rows.map((r) => r.slug)), name: dup(rows.map((r) => r.name)) };
    for (const [what, value] of Object.entries(checks)) {
      if (value) ctx.addIssue({ code: 'custom', message: `Duplicate ${what}: ${value}` });
    }
  });

type SeedBrand = z.output<typeof seedSchema>[number];

const LOGOS: SeedImageConfig = {
  dir: 'brands',
  /** Same Cloudinary folder as the admin brand logo (brands.service BRAND_FOLDER). */
  folder: 'brands',
  word: 'logo',
  noun: ['brand', 'brands'],
  find: (slug) =>
    prisma.brand.findUniqueOrThrow({
      where: { slug },
      select: { id: true, imageUrl: true, imagePublicId: true },
    }),
  save: async (id, previous, image) =>
    (await prisma.brand.updateMany({ where: { id, imagePublicId: previous }, data: image })).count,
};

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/** Stops before any write if a listed name belongs to another brand (different slug). */
async function checkNameClashes(brands: SeedBrand[]) {
  const holders = await prisma.brand.findMany({
    where: { name: { in: brands.map((b) => b.name) } },
    select: { slug: true, name: true },
  });
  const clashes = holders.flatMap((holder) => {
    const wanted = brands.find((b) => b.name === holder.name)!;
    return wanted.slug === holder.slug
      ? []
      : [`- "${holder.name}" is wanted for "${wanted.slug}" but belongs to "${holder.slug}"`];
  });
  if (clashes.length) {
    fail(
      `Brand names already used by another slug (rename or merge them in the admin, ` +
        `or fix seeds/brands.json); nothing was written:\n${clashes.join('\n')}`,
    );
  }
}

async function upsertText(brands: SeedBrand[]) {
  const existing = new Set(
    (await prisma.brand.findMany({ select: { slug: true } })).map((b) => b.slug),
  );

  await prisma.$transaction(
    brands.map(({ slug, image: _image, ...data }) =>
      prisma.brand.upsert({ where: { slug }, create: { slug, ...data }, update: data }),
    ),
  );

  const created = brands.filter((b) => !existing.has(b.slug)).length;
  const active = brands.filter((b) => b.isActive).length;
  console.log(
    `Brands: ${created} created, ${brands.length - created} updated ` +
      `(${active} active, ${brands.length - active} inactive).`,
  );
}

// ---------------------------------------------------------------------------
// Brands not in the file
// ---------------------------------------------------------------------------

async function listOthers(brands: SeedBrand[]) {
  const others = await prisma.brand.findMany({
    where: { slug: { notIn: brands.map((b) => b.slug) } },
    select: { slug: true, name: true, isActive: true, _count: { select: { products: true } } },
    orderBy: { name: 'asc' },
  });
  if (others.length === 0) {
    console.log('No other brands in the database.');
    return;
  }
  console.log('Brands not in the seed file (left unchanged):');
  for (const b of others) {
    console.log(
      `- ${b.slug} (${b.name}${b.isActive ? '' : ', inactive'}): ${b._count.products} product(s)`,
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

  const brands = seedSchema.parse(JSON.parse(await readFile(SEED_FILE, 'utf8')));
  const logos = await readSeedImages(LOGOS, brands);

  await checkNameClashes(brands);
  await upsertText(brands);
  await seedImages(LOGOS, brands, logos, force);
  await listOthers(brands);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

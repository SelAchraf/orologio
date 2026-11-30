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
 * Run: pnpm --filter server db:seed:categories [-- --force-images]
 */
import { readFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import { prisma } from '../src/lib/prisma.js';
import * as cloudinary from '../src/lib/cloudinary.js';
import { SLUG_PATTERN } from '../src/lib/slug.js';
import { ALLOWED_MIME, MAX_IMAGE_BYTES } from '../src/middleware/upload.js';

const IMAGES_DIR = new URL('../../client/public/categories/', import.meta.url);
const SEED_FILE = new URL('./seeds/categories.json', import.meta.url);
/** Same Cloudinary folder as the admin category image (categories.service CATEGORY_FOLDER). */
const CATEGORY_FOLDER = 'categories';
const IMAGE_FILE = /^[^/\\]+\.(png|jpe?g|webp|avif)$/i;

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
      image: z.string().regex(IMAGE_FILE, 'image must be a file name').optional(),
    }),
  )
  .refine((rows) => new Set(rows.map((r) => r.slug)).size === rows.length, 'Duplicate slugs');

type SeedCategory = z.output<typeof seedSchema>[number];

function fail(message: string): never {
  throw new Error(message);
}

/** Cloudinary name of a category's seed image; stable per slug. */
function assetName(slug: string) {
  return `seed-${slug}`;
}

// ---------------------------------------------------------------------------
// Image files: all read and checked before anything is written
// ---------------------------------------------------------------------------

async function readImages(categories: SeedCategory[]): Promise<Map<string, Buffer>> {
  const wanted = categories.filter((c) => c.image);
  if (wanted.length === 0) return new Map();
  let onDisk: string[];
  try {
    onDisk = readdirSync(IMAGES_DIR);
  } catch {
    fail('Folder not found: client/public/categories');
  }
  const entries = await Promise.all(
    wanted.map(async ({ slug, image }) => {
      const path = `client/public/categories/${image}`;
      if (!onDisk.includes(image!)) fail(`Missing file for "${slug}": ${path}`);
      const buffer = await readFile(new URL(image!, IMAGES_DIR));
      if (buffer.length > MAX_IMAGE_BYTES) fail(`${path} is larger than 5 MB`);
      const type = await fileTypeFromBuffer(buffer);
      if (!type || !ALLOWED_MIME.has(type.mime)) {
        fail(`${path} is not a JPEG, PNG, WebP or AVIF image`);
      }
      return [slug, buffer] as const;
    }),
  );
  return new Map(entries);
}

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
// One category image
// ---------------------------------------------------------------------------

type ImageOutcome = 'uploaded' | 'present' | 'kept';

async function seedImage(slug: string, buffer: Buffer, force: boolean): Promise<ImageOutcome> {
  const publicId = cloudinary.publicIdFor(CATEGORY_FOLDER, assetName(slug));
  const category = await prisma.category.findUniqueOrThrow({
    where: { slug },
    select: { id: true, imageUrl: true, imagePublicId: true },
  });
  const previous = category.imagePublicId;
  if (previous === publicId && category.imageUrl) return 'present';
  if (previous && previous !== publicId && !force) {
    console.log(`  ${slug}: kept existing image (${previous})`);
    return 'kept';
  }

  // overwrite: false — an asset left by an interrupted run is reused, not uploaded again.
  const uploaded = await cloudinary.uploadImage(buffer, CATEGORY_FOLDER, assetName(slug));
  try {
    if (uploaded.publicId !== publicId) {
      fail(`Cloudinary returned public id ${uploaded.publicId}, expected ${publicId}`);
    }
    // Only if the category still points where it did when read; otherwise someone changed it meanwhile.
    const written = await prisma.category.updateMany({
      where: { id: category.id, imagePublicId: previous },
      data: { imageUrl: uploaded.url, imagePublicId: publicId },
    });
    if (written.count !== 1) fail(`${slug}: the category image changed during the seed`);
  } catch (error) {
    await cloudinary.deleteImage(uploaded.publicId).catch((e: unknown) => {
      console.error(`  ! could not delete ${uploaded.publicId} after the failure:`, e);
    });
    throw error;
  }

  if (previous && previous !== publicId) {
    // Same as the admin: the category is already updated, so a failed delete is only reported.
    await cloudinary.deleteImage(previous).then(
      () => console.log(`  ${slug}: replaced the owner's image (${previous} deleted)`),
      (e: unknown) => console.warn(`  ! ${slug}: replaced, but could not delete ${previous}:`, e),
    );
  }
  return 'uploaded';
}

async function seedImages(categories: SeedCategory[], images: Map<string, Buffer>, force: boolean) {
  const count = { uploaded: 0, present: 0, kept: 0, skipped: 0 };
  const withImage = categories.filter((c) => images.has(c.slug));
  if (withImage.length && !cloudinary.isConfigured()) {
    console.warn(
      `! Cloudinary is not configured (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, ` +
        `CLOUDINARY_API_SECRET): ${withImage.length} category image(s) skipped. ` +
        `Local /categories/... URLs are never stored (D-012).`,
    );
    count.skipped = withImage.length;
  } else {
    for (const { slug } of withImage) count[await seedImage(slug, images.get(slug)!, force)]++;
  }
  const noImage = categories.length - withImage.length;
  console.log(
    `Images: ${count.uploaded} uploaded, ${count.present} already present, ` +
      `${count.kept} kept (owner's), ${count.skipped} skipped` +
      (noImage
        ? `; ${noImage} categor${noImage === 1 ? 'y has' : 'ies have'} no seed image.`
        : '.'),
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
  const images = await readImages(categories);

  await upsertText(categories);
  await seedImages(categories, images, force);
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

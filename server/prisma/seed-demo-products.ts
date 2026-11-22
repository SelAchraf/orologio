/**
 * Seeds a demo watch catalog from prisma/seeds/demo-products.json and the photos in
 * client/public/watches/<men|women|mixte>/<product folder>/ (one folder = one product, files in the
 * order listed in the JSON; the first is the main image).
 *
 * - Idempotent: products are matched by slug (all start with "demo-"), variants by SKU, categories,
 *   brands and attribute values by slug. A rerun with an unchanged file writes nothing. Stock is only
 *   set when a variant is created, so later sales and adjustments are kept.
 * - Images (D-012): uploaded to Cloudinary under CLOUDINARY_FOLDER/<productId>/<file name>. That fixed
 *   public id is how a rerun recognises an image that is already there; it is never uploaded twice.
 *   Without Cloudinary credentials the script stops; it never stores local /watches/... URLs.
 * - Each product is written in one transaction. If it fails, the images uploaded for it are deleted
 *   and the script stops.
 * - --reset deletes every product whose slug starts with "demo-" and its Cloudinary images, and
 *   refuses if any of them appears in an order or boutique sale. It does not reseed.
 *
 * Run: pnpm --filter server db:seed:demo-products [-- --reset]
 */
import { readFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import { Prisma } from '../src/generated/prisma/client.js';
import { prisma } from '../src/lib/prisma.js';
import * as cloudinary from '../src/lib/cloudinary.js';
import { moneySchema } from '../src/lib/money.js';
import { SLUG_PATTERN, slugify } from '../src/lib/slug.js';

const PREFIX = 'demo-';
const WATCHES_DIR = new URL('../../client/public/watches/', import.meta.url);
const SEED_FILE = new URL('./seeds/demo-products.json', import.meta.url);
/** Same limits as the admin upload (D-012). */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 12;
const ACCEPTED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const IMAGE_FILE = /^[^/\\]+\.(png|jpe?g|webp)$/i;

const GENDERS = {
  men: { gender: 'MEN', value: 'men', letter: 'M' },
  women: { gender: 'WOMEN', value: 'women', letter: 'W' },
  mixte: { gender: 'UNISEX', value: 'unisex', letter: 'U' },
} as const;
type GenderDir = keyof typeof GENDERS;
/** Attributes the file may set; Gender always comes from the folder. */
const ATTRIBUTES = ['movement', 'display', 'strap', 'case-size', 'water-resistance'] as const;

// ---------------------------------------------------------------------------
// Seed file
// ---------------------------------------------------------------------------

const slug = z.string().regex(SLUG_PATTERN).max(80);
const name = z.string().trim().min(1).max(160);
const text = z.string().trim().min(1).max(10_000);

const variantSchema = z.object({
  sku: z.string().regex(/^DEMO-[MWU]-\d{3}(?:-[A-Z0-9]+)?$/, 'SKU must be DEMO-<M|W|U>-<NNN>[-X]'),
  nameFr: name,
  nameAr: name,
  price: moneySchema,
  stockQuantity: z.number().int().min(0).max(1_000_000),
  isDefault: z.boolean(),
  /** Files of this product that show this variant (D-029); the others are shared. */
  images: z.array(z.string()).default([]),
});

const productSchema = z
  .object({
    folder: z.string().regex(/^(men|women|mixte)\/[^/\\]+$/, 'folder must be <gender>/<name>'),
    images: z.array(z.string().regex(IMAGE_FILE)).min(1).max(MAX_IMAGES),
    gender: z.enum(['MEN', 'WOMEN', 'UNISEX']),
    slug: slug.refine((s) => s.startsWith(PREFIX), `slug must start with "${PREFIX}"`),
    nameFr: name,
    nameAr: name,
    descriptionFr: text,
    descriptionAr: text,
    brand: slug.nullable(),
    categories: z.array(slug).min(1).max(2),
    attributes: z.partialRecord(z.enum(ATTRIBUTES), slug).default({}),
    isFeatured: z.boolean(),
    variants: z.array(variantSchema).min(1).max(20),
  })
  .superRefine((p, ctx) => {
    const g = GENDERS[p.folder.split('/')[0] as GenderDir];
    if (p.gender !== g.gender) {
      ctx.addIssue({ code: 'custom', message: `gender must be ${g.gender} for ${p.folder}` });
    }
    if (p.variants.filter((v) => v.isDefault).length !== 1) {
      ctx.addIssue({ code: 'custom', message: `${p.folder}: exactly one default variant` });
    }
    for (const v of p.variants) {
      if (v.sku[5] !== g.letter) {
        ctx.addIssue({ code: 'custom', message: `${v.sku}: must start with DEMO-${g.letter}-` });
      }
      const unknown = v.images.filter((f) => !p.images.includes(f));
      if (unknown.length) {
        ctx.addIssue({ code: 'custom', message: `${v.sku}: unknown images ${unknown.join(', ')}` });
      }
    }
    const names = p.images.map(assetName);
    if (new Set(names).size !== names.length || new Set(p.images).size !== p.images.length) {
      ctx.addIssue({ code: 'custom', message: `${p.folder}: duplicate image names` });
    }
  });

const seedSchema = z
  .array(productSchema)
  .min(1)
  .superRefine((rows, ctx) => {
    const dup = (values: string[]) => values.find((v, i) => values.indexOf(v) !== i);
    const checks = {
      slug: dup(rows.map((r) => r.slug)),
      folder: dup(rows.map((r) => r.folder)),
      SKU: dup(rows.flatMap((r) => r.variants.map((v) => v.sku))),
    };
    for (const [what, value] of Object.entries(checks)) {
      if (value) ctx.addIssue({ code: 'custom', message: `Duplicate ${what}: ${value}` });
    }
  });

type SeedProduct = z.output<typeof productSchema>;

/** Cloudinary name of an image file: "01.jpeg" → "01-jpeg" (unique per product, stable). */
function assetName(file: string) {
  return slugify(file);
}

function fail(message: string): never {
  throw new Error(message);
}

// ---------------------------------------------------------------------------
// Lookups: everything is resolved by slug before writing, and missing ones fail loudly
// ---------------------------------------------------------------------------

async function resolveLookups(products: SeedProduct[]) {
  const [categories, brands, values] = await Promise.all([
    prisma.category.findMany({ select: { id: true, slug: true } }),
    prisma.brand.findMany({ select: { id: true, slug: true } }),
    prisma.attributeValue.findMany({
      select: { id: true, slug: true, attribute: { select: { slug: true } } },
    }),
  ]);
  const categoryIds = new Map(categories.map((c) => [c.slug, c.id]));
  const brandIds = new Map(brands.map((b) => [b.slug, b.id]));
  const valueIds = new Map(values.map((v) => [`${v.attribute.slug}:${v.slug}`, v.id]));

  const missing = new Set<string>();
  for (const p of products) {
    for (const c of p.categories) if (!categoryIds.has(c)) missing.add(`category "${c}"`);
    if (p.brand && !brandIds.has(p.brand)) missing.add(`brand "${p.brand}"`);
    for (const [attribute, value] of Object.entries(p.attributes)) {
      if (!valueIds.has(`${attribute}:${value}`)) missing.add(`${attribute} value "${value}"`);
    }
  }
  for (const g of Object.values(GENDERS)) {
    if (!valueIds.has(`gender:${g.value}`)) missing.add(`gender value "${g.value}"`);
  }
  if (missing.size) fail(`Not found in the database: ${[...missing].join(', ')}`);

  return {
    category: (s: string) => categoryIds.get(s)!,
    brand: (s: string | null) => (s ? brandIds.get(s)! : null),
    value: (attribute: string, s: string) => valueIds.get(`${attribute}:${s}`)!,
  };
}
type Lookups = Awaited<ReturnType<typeof resolveLookups>>;

// ---------------------------------------------------------------------------
// Image files
// ---------------------------------------------------------------------------

interface ImageFile {
  file: string;
  buffer: Buffer;
}

/** Reads and checks the listed files; warns about images in the folder that the JSON leaves out. */
async function readImages(p: SeedProduct): Promise<ImageFile[]> {
  const dir = new URL(`${p.folder}/`, WATCHES_DIR);
  let onDisk: string[];
  try {
    onDisk = readdirSync(dir);
  } catch {
    fail(`Folder not found: client/public/watches/${p.folder}`);
  }
  const unlisted = onDisk.filter((f) => IMAGE_FILE.test(f) && !p.images.includes(f));
  if (unlisted.length) {
    console.warn(`  ! ${p.folder}: not in the JSON, skipped: ${unlisted.join(', ')}`);
  }
  return Promise.all(
    p.images.map(async (file) => {
      if (!onDisk.includes(file)) fail(`Missing file: client/public/watches/${p.folder}/${file}`);
      const buffer = await readFile(new URL(file, dir));
      if (buffer.length > MAX_IMAGE_BYTES) fail(`${p.folder}/${file} is larger than 5 MB`);
      const type = await fileTypeFromBuffer(buffer);
      if (!type || !ACCEPTED_MIME.has(type.mime)) {
        fail(`${p.folder}/${file} is not a JPEG, PNG or WebP image`);
      }
      return { file, buffer };
    }),
  );
}

// ---------------------------------------------------------------------------
// One product
// ---------------------------------------------------------------------------

type Outcome = 'created' | 'updated' | 'unchanged';
interface ProductResult {
  outcome: Outcome;
  uploaded: number;
}

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

async function seedProduct(p: SeedProduct, lookups: Lookups): Promise<ProductResult> {
  const images = await readImages(p);
  const brandId = lookups.brand(p.brand);
  const categoryIds = p.categories.map(lookups.category);
  const genderValue = GENDERS[p.folder.split('/')[0] as GenderDir].value;
  const valueIds = [
    lookups.value('gender', genderValue),
    ...Object.entries(p.attributes).map(([attribute, value]) => lookups.value(attribute, value)),
  ];
  const fields = {
    nameFr: p.nameFr,
    nameAr: p.nameAr,
    descriptionFr: p.descriptionFr,
    descriptionAr: p.descriptionAr,
    gender: p.gender,
    brandId,
    isFeatured: p.isFeatured,
    isPublished: true,
  };

  // Assets uploaded during this attempt; deleted again if the transaction fails.
  const uploadedNow: string[] = [];
  try {
    return await prisma.$transaction(
      async (tx) => {
        let changed = false;
        const existing = await tx.product.findUnique({
          where: { slug: p.slug },
          select: {
            id: true,
            nameFr: true,
            nameAr: true,
            descriptionFr: true,
            descriptionAr: true,
            gender: true,
            brandId: true,
            isFeatured: true,
            isPublished: true,
            categories: { select: { categoryId: true } },
            attributeValues: { select: { attributeValueId: true } },
          },
        });

        // A SKU of this file must not belong to another product.
        const clash = await tx.productVariant.findFirst({
          where: {
            sku: { in: p.variants.map((v) => v.sku) },
            ...(existing ? { NOT: { productId: existing.id } } : {}),
          },
          select: { sku: true, product: { select: { slug: true } } },
        });
        if (clash) fail(`SKU ${clash.sku} already belongs to product "${clash.product.slug}"`);

        let productId: string;
        if (!existing) {
          const created = await tx.product.create({
            data: {
              ...fields,
              slug: p.slug,
              publishedAt: new Date(),
              categories: { create: categoryIds.map((categoryId) => ({ categoryId })) },
              attributeValues: {
                create: valueIds.map((attributeValueId) => ({ attributeValueId })),
              },
            },
            select: { id: true },
          });
          productId = created.id;
          changed = true;
        } else {
          productId = existing.id;
          const differs = (Object.keys(fields) as (keyof typeof fields)[]).some(
            (k) => existing[k] !== fields[k],
          );
          if (differs) {
            await tx.product.update({
              where: { id: productId },
              data: { ...fields, ...(existing.isPublished ? {} : { publishedAt: new Date() }) },
            });
            changed = true;
          }
          if (
            !sameIds(
              existing.categories.map((c) => c.categoryId),
              categoryIds,
            )
          ) {
            await tx.productCategory.deleteMany({ where: { productId } });
            await tx.productCategory.createMany({
              data: categoryIds.map((categoryId) => ({ productId, categoryId })),
            });
            changed = true;
          }
          if (
            !sameIds(
              existing.attributeValues.map((a) => a.attributeValueId),
              valueIds,
            )
          ) {
            await tx.productAttributeValue.deleteMany({ where: { productId } });
            await tx.productAttributeValue.createMany({
              data: valueIds.map((attributeValueId) => ({ productId, attributeValueId })),
            });
            changed = true;
          }
        }

        // Variants by SKU; stock is only written on creation.
        const variantIds = new Map<string, string>();
        for (const [sortOrder, v] of p.variants.entries()) {
          const data = {
            nameFr: v.nameFr,
            nameAr: v.nameAr,
            price: new Prisma.Decimal(v.price),
            isDefault: v.isDefault,
            isActive: true,
            sortOrder,
          };
          const current = await tx.productVariant.findUnique({
            where: { sku: v.sku },
            select: {
              id: true,
              nameFr: true,
              nameAr: true,
              price: true,
              isDefault: true,
              isActive: true,
              sortOrder: true,
            },
          });
          if (!current) {
            const created = await tx.productVariant.create({
              data: { ...data, productId, sku: v.sku, stockQuantity: v.stockQuantity },
              select: { id: true },
            });
            variantIds.set(v.sku, created.id);
            changed = true;
            continue;
          }
          variantIds.set(v.sku, current.id);
          const differs =
            current.nameFr !== data.nameFr ||
            current.nameAr !== data.nameAr ||
            !current.price.equals(data.price) ||
            current.isDefault !== data.isDefault ||
            current.isActive !== data.isActive ||
            current.sortOrder !== data.sortOrder;
          if (differs) {
            await tx.productVariant.update({ where: { id: current.id }, data });
            changed = true;
          }
        }
        const others = await tx.productVariant.findMany({
          where: { productId, sku: { notIn: p.variants.map((v) => v.sku) } },
          select: { sku: true },
        });
        if (others.length) {
          // Variants added in the admin are left alone, but only one may stay the default.
          console.warn(`  ! ${p.slug}: variants not in the JSON kept: ${others.map((o) => o.sku)}`);
          const demoted = await tx.productVariant.updateMany({
            where: { productId, isDefault: true, sku: { notIn: p.variants.map((v) => v.sku) } },
            data: { isDefault: false },
          });
          if (demoted.count) changed = true;
        }

        // Images by their fixed Cloudinary public id.
        const stored = await tx.productImage.findMany({
          where: { productId },
          select: {
            id: true,
            publicId: true,
            sortOrder: true,
            altFr: true,
            altAr: true,
            variantId: true,
          },
        });
        const byPublicId = new Map(stored.map((s) => [s.publicId, s]));
        const expected = new Set<string>();
        for (const [sortOrder, { file, buffer }] of images.entries()) {
          const publicId = cloudinary.publicIdFor(productId, assetName(file));
          expected.add(publicId);
          const owner = p.variants.find((v) => v.images.includes(file));
          const data = {
            sortOrder,
            altFr: `${p.nameFr}, photo ${sortOrder + 1} sur ${images.length}`,
            altAr: `${p.nameAr}، الصورة ${sortOrder + 1} من ${images.length}`,
            variantId: owner ? variantIds.get(owner.sku)! : null,
          };
          const row = byPublicId.get(publicId);
          if (row) {
            if (
              row.sortOrder !== data.sortOrder ||
              row.altFr !== data.altFr ||
              row.altAr !== data.altAr ||
              row.variantId !== data.variantId
            ) {
              await tx.productImage.update({ where: { id: row.id }, data });
              changed = true;
            }
            continue;
          }
          // overwrite: false — an asset left by an interrupted run is reused, not replaced.
          const uploaded = await cloudinary.uploadImage(buffer, productId, assetName(file));
          if (uploaded.publicId !== publicId) {
            uploadedNow.push(uploaded.publicId);
            fail(`Cloudinary returned public id ${uploaded.publicId}, expected ${publicId}`);
          }
          uploadedNow.push(publicId);
          await tx.productImage.create({
            data: { ...data, productId, url: uploaded.url, publicId },
          });
          changed = true;
        }
        const unknown = stored.filter((s) => !expected.has(s.publicId));
        if (unknown.length) {
          console.warn(`  ! ${p.slug}: ${unknown.length} image(s) not in the JSON kept`);
        }

        const outcome: Outcome = !existing ? 'created' : changed ? 'updated' : 'unchanged';
        return { outcome, uploaded: uploadedNow.length };
      },
      { timeout: 180_000, maxWait: 10_000 },
    );
  } catch (error) {
    for (const publicId of uploadedNow) {
      await cloudinary.deleteImage(publicId).catch((e: unknown) => {
        console.error(`  ! could not delete ${publicId} after the failure:`, e);
      });
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Reset
// ---------------------------------------------------------------------------

async function reset() {
  const products = await prisma.product.findMany({
    where: { slug: { startsWith: PREFIX } },
    select: {
      id: true,
      slug: true,
      gender: true,
      images: { select: { publicId: true } },
      _count: { select: { orderItems: true } },
      variants: { select: { _count: { select: { orderItems: true } } } },
    },
  });
  const ordered = products.filter(
    (p) => p._count.orderItems > 0 || p.variants.some((v) => v._count.orderItems > 0),
  );
  if (ordered.length) {
    fail(
      `Refusing to reset: ${ordered.length} demo product(s) appear in orders or boutique sales ` +
        `(${ordered.map((p) => p.slug).join(', ')}). Unpublish them in the admin instead.`,
    );
  }
  for (const p of products) {
    // Assets first: if one cannot be deleted, the product stays and the reset can be rerun.
    for (const image of p.images) await cloudinary.deleteImage(image.publicId);
    await prisma.product.delete({ where: { id: p.id } });
  }
  const count = (g: string) => products.filter((p) => p.gender === g).length;
  console.log(
    `Reset: deleted ${products.length} demo product(s) (men ${count('MEN')}, women ` +
      `${count('WOMEN')}, unisex ${count('UNISEX')}) and ` +
      `${products.reduce((n, p) => n + p.images.length, 0)} image(s).`,
  );
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const unknownArgs = args.filter((a) => a !== '--reset');
  if (unknownArgs.length) fail(`Unknown argument(s): ${unknownArgs.join(' ')}`);

  if (!cloudinary.isConfigured()) {
    fail(
      'Cloudinary is not configured: set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and ' +
        'CLOUDINARY_API_SECRET in server/.env. Demo images are never stored as local URLs (D-012).',
    );
  }
  if (args.includes('--reset')) return reset();

  const products = seedSchema.parse(JSON.parse(await readFile(SEED_FILE, 'utf8')));
  const lookups = await resolveLookups(products);

  const summary = new Map<string, Record<Outcome | 'images', number>>();
  for (const p of products) {
    const result = await seedProduct(p, lookups);
    console.log(`${result.outcome.padEnd(9)} ${p.slug} (${result.uploaded} image(s) uploaded)`);
    const s = summary.get(p.gender) ?? { created: 0, updated: 0, unchanged: 0, images: 0 };
    s[result.outcome]++;
    s.images += result.uploaded;
    summary.set(p.gender, s);
  }

  console.log('\nDemo catalog:');
  for (const g of Object.values(GENDERS)) {
    const s = summary.get(g.gender);
    const total = await prisma.product.count({
      where: { slug: { startsWith: PREFIX }, gender: g.gender },
    });
    console.log(
      `- ${g.gender.padEnd(6)} ${s?.created ?? 0} created, ${s?.updated ?? 0} updated, ` +
        `${s?.unchanged ?? 0} unchanged, ${s?.images ?? 0} image(s) uploaded; ` +
        `${total} demo product(s) in the database`,
    );
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

/**
 * Shared by the seeds that give each row a picture from client/public/<dir>/ (categories, brands).
 *
 * - Every listed file must exist and pass the admin upload rules (≤ 5 MB, content sniffed as JPEG,
 *   PNG, WebP or AVIF; D-012, D-026). All files are read and checked before anything is written.
 * - Upload to Cloudinary under <CLOUDINARY_FOLDER>/<folder>/ with the fixed public id "seed-<slug>",
 *   which is how a rerun recognises a picture that is already there; it is never uploaded twice.
 * - A picture the owner set in the admin (any other public id) is kept unless `force`, which replaces
 *   it and deletes the owner's file afterwards, as the admin does. A row with no picture gets the
 *   seed picture.
 * - Without Cloudinary credentials pictures are skipped with a warning; local URLs are never stored.
 * - If writing a row fails after its picture was uploaded in this run, that asset is deleted again
 *   and the error is rethrown.
 */
import { readFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import * as cloudinary from '../../src/lib/cloudinary.js';
import { ALLOWED_MIME, MAX_IMAGE_BYTES } from '../../src/middleware/upload.js';

/** A bare file name in client/public/<dir>/ with an accepted extension. */
export const imageFileSchema = z
  .string()
  .regex(/^[^/\\]+\.(png|jpe?g|webp|avif)$/i, 'image must be a file name');

export function fail(message: string): never {
  throw new Error(message);
}

export interface SeedImageRow {
  id: string;
  imageUrl: string | null;
  imagePublicId: string | null;
}

export interface SeedImageConfig {
  /** Folder in client/public/ holding the files ("categories", "brands"). */
  dir: string;
  /** Cloudinary subfolder; the same one the admin upload uses for this model. */
  folder: string;
  /** What the picture is called in log lines: "image", "logo". */
  word: string;
  /** Row noun, singular and plural: ["category", "categories"]. */
  noun: readonly [string, string];
  find(slug: string): Promise<SeedImageRow>;
  /**
   * Points the row at the new picture only if it still has `previous` (otherwise someone changed it
   * meanwhile); returns the number of rows written.
   */
  save(
    id: string,
    previous: string | null,
    image: { imageUrl: string; imagePublicId: string },
  ): Promise<number>;
}

/** Cloudinary name of a row's seed picture; stable per slug. */
function assetName(slug: string) {
  return `seed-${slug}`;
}

export async function readSeedImages(
  config: SeedImageConfig,
  rows: { slug: string; image?: string | undefined }[],
): Promise<Map<string, Buffer>> {
  const wanted = rows.filter((r) => r.image);
  if (wanted.length === 0) return new Map();
  const dirUrl = new URL(`../../../client/public/${config.dir}/`, import.meta.url);
  let onDisk: string[];
  try {
    onDisk = readdirSync(dirUrl);
  } catch {
    fail(`Folder not found: client/public/${config.dir}`);
  }
  const entries = await Promise.all(
    wanted.map(async ({ slug, image }) => {
      const path = `client/public/${config.dir}/${image}`;
      if (!onDisk.includes(image!)) fail(`Missing file for "${slug}": ${path}`);
      const buffer = await readFile(new URL(image!, dirUrl));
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

type ImageOutcome = 'uploaded' | 'present' | 'kept';

async function seedImage(
  config: SeedImageConfig,
  slug: string,
  buffer: Buffer,
  force: boolean,
): Promise<ImageOutcome> {
  const { word } = config;
  const publicId = cloudinary.publicIdFor(config.folder, assetName(slug));
  const row = await config.find(slug);
  const previous = row.imagePublicId;
  if (previous === publicId && row.imageUrl) return 'present';
  if (previous && previous !== publicId && !force) {
    console.log(`  ${slug}: kept existing ${word} (${previous})`);
    return 'kept';
  }

  // overwrite: false — an asset left by an interrupted run is reused, not uploaded again.
  const uploaded = await cloudinary.uploadImage(buffer, config.folder, assetName(slug));
  try {
    if (uploaded.publicId !== publicId) {
      fail(`Cloudinary returned public id ${uploaded.publicId}, expected ${publicId}`);
    }
    const written = await config.save(row.id, previous, {
      imageUrl: uploaded.url,
      imagePublicId: publicId,
    });
    if (written !== 1) fail(`${slug}: the ${config.noun[0]} ${word} changed during the seed`);
  } catch (error) {
    await cloudinary.deleteImage(uploaded.publicId).catch((e: unknown) => {
      console.error(`  ! could not delete ${uploaded.publicId} after the failure:`, e);
    });
    throw error;
  }

  if (previous && previous !== publicId) {
    // Same as the admin: the row is already updated, so a failed delete is only reported.
    await cloudinary.deleteImage(previous).then(
      () => console.log(`  ${slug}: replaced the owner's ${word} (${previous} deleted)`),
      (e: unknown) => console.warn(`  ! ${slug}: replaced, but could not delete ${previous}:`, e),
    );
  }
  return 'uploaded';
}

/** Uploads and links every row's seed picture, then prints a one-line summary. */
export async function seedImages(
  config: SeedImageConfig,
  rows: { slug: string }[],
  images: Map<string, Buffer>,
  force: boolean,
) {
  const { word, noun } = config;
  const count = { uploaded: 0, present: 0, kept: 0, skipped: 0 };
  const withImage = rows.filter((r) => images.has(r.slug));
  if (withImage.length && !cloudinary.isConfigured()) {
    console.warn(
      `! Cloudinary is not configured (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, ` +
        `CLOUDINARY_API_SECRET): ${withImage.length} ${noun[0]} ${word}(s) skipped. ` +
        `Local /${config.dir}/... URLs are never stored (D-012).`,
    );
    count.skipped = withImage.length;
  } else {
    for (const { slug } of withImage) {
      count[await seedImage(config, slug, images.get(slug)!, force)]++;
    }
  }
  const none = rows.length - withImage.length;
  const label = word[0]!.toUpperCase() + word.slice(1) + 's';
  console.log(
    `${label}: ${count.uploaded} uploaded, ${count.present} already present, ` +
      `${count.kept} kept (owner's), ${count.skipped} skipped` +
      (none
        ? `; ${none} ${none === 1 ? `${noun[0]} has` : `${noun[1]} have`} no seed ${word}.`
        : '.'),
  );
}

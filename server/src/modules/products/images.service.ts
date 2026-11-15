import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import * as cloudinary from '../../lib/cloudinary.js';
import { getAdmin } from './products.service.js';
import type { UpdateImageInput } from './images.schemas.js';

const MAX_IMAGES_PER_PRODUCT = 12;

function ensureUploadsEnabled() {
  if (!cloudinary.isConfigured()) {
    throw AppError.serviceUnavailable('Image uploads are not configured');
  }
}

export async function upload(
  productId: string,
  file: Buffer,
  alt: { altAr?: string; altFr?: string },
) {
  ensureUploadsEnabled();
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      _count: { select: { images: true } },
      images: { select: { sortOrder: true }, orderBy: { sortOrder: 'desc' }, take: 1 },
    },
  });
  if (!product) throw AppError.notFound('Product not found');
  if (product._count.images >= MAX_IMAGES_PER_PRODUCT) {
    throw AppError.conflict(`A product can have at most ${MAX_IMAGES_PER_PRODUCT} images`);
  }

  const uploaded = await cloudinary.uploadImage(file, productId);
  const nextSort = (product.images[0]?.sortOrder ?? -1) + 1;
  await prisma.productImage.create({
    data: {
      productId,
      url: uploaded.url,
      publicId: uploaded.publicId,
      altAr: alt.altAr ?? null,
      altFr: alt.altFr ?? null,
      sortOrder: nextSort,
    },
  });
  return getAdmin(productId);
}

export async function update(productId: string, imageId: string, input: UpdateImageInput) {
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
    select: { id: true },
  });
  if (!image) throw AppError.notFound('Image not found');
  await prisma.productImage.update({ where: { id: imageId }, data: input });
  return getAdmin(productId);
}

/** Sets sortOrder by position. Every image of the product must be listed exactly once. */
export async function reorder(productId: string, imageIds: string[]) {
  const images = await prisma.productImage.findMany({ where: { productId }, select: { id: true } });
  const existing = new Set(images.map((i) => i.id));
  const unique = new Set(imageIds);
  if (
    unique.size !== imageIds.length ||
    unique.size !== existing.size ||
    ![...unique].every((id) => existing.has(id))
  ) {
    throw AppError.badRequest('imageIds must list every image of the product exactly once');
  }
  await prisma.$transaction(
    imageIds.map((id, index) =>
      prisma.productImage.update({ where: { id }, data: { sortOrder: index } }),
    ),
  );
  return getAdmin(productId);
}

export async function remove(productId: string, imageId: string) {
  ensureUploadsEnabled();
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
    select: { id: true, publicId: true },
  });
  if (!image) throw AppError.notFound('Image not found');
  await cloudinary.deleteImage(image.publicId);
  await prisma.productImage.delete({ where: { id: imageId } });
  return getAdmin(productId);
}

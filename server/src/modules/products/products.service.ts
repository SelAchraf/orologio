import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { decimal } from '../../lib/money.js';
import { paginate, pageMeta } from '../../lib/pagination.js';
import { normalizeBarcode } from '../../lib/barcode.js';
import {
  attributeConditions,
  resolveAttributeFilters,
  type ResolvedAttributeFilter,
} from '../attributes/attribute-filters.js';
import type { AttributeFilters } from '../attributes/attributes.schemas.js';
import { isUniqueViolation } from '../orders/orders.service.js';
import {
  assertBarcodesFree,
  assertSkusNotBarcodes,
  barcodeInUse,
  lockCodes,
  normalizeList,
} from './barcodes.service.js';
import type {
  AdminListProductsQuery,
  CreateProductInput,
  PublicListProductsQuery,
  PublicProductFilters,
  UpdateProductInput,
  UpdateVariantInput,
  VariantInput,
} from './products.schemas.js';

type Tx = Prisma.TransactionClient;
type Gender = CreateProductInput['gender'];

// ---------------------------------------------------------------------------
// Selects
// ---------------------------------------------------------------------------

const variantSelect = {
  id: true,
  sku: true,
  nameAr: true,
  nameFr: true,
  price: true,
  stockQuantity: true,
  isDefault: true,
  isActive: true,
  sortOrder: true,
} as const;

/** Admin payloads add the variant's supplier barcodes (D-043); public payloads never do. */
const adminVariantSelect = {
  ...variantSelect,
  barcodes: { select: { id: true, code: true }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.ProductVariantSelect;

const imageSelect = { id: true, url: true, altAr: true, altFr: true, sortOrder: true } as const;
/** Detail responses also say which variant each image shows (D-029); list responses do not. */
const detailImages = {
  select: { ...imageSelect, variantId: true },
  orderBy: { sortOrder: 'asc' },
} satisfies Prisma.Product$imagesArgs;
const brandSelect = { id: true, slug: true, name: true } as const;
const categorySelect = { id: true, slug: true, nameAr: true, nameFr: true } as const;

/** A product's attribute values with their attribute, ordered like the storefront filters (D-027). */
const attributeValuesSelect = {
  select: {
    attributeValue: {
      select: {
        id: true,
        slug: true,
        label: true,
        labelAr: true,
        sortOrder: true,
        attribute: { select: { id: true, slug: true, name: true, nameAr: true, sortOrder: true } },
      },
    },
  },
  orderBy: [
    { attributeValue: { attribute: { sortOrder: 'asc' } } },
    { attributeValue: { sortOrder: 'asc' } },
  ],
} satisfies Prisma.Product$attributeValuesArgs;

const adminListSelect = {
  id: true,
  slug: true,
  nameAr: true,
  nameFr: true,
  descriptionAr: true,
  descriptionFr: true,
  gender: true,
  isPublished: true,
  isFeatured: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  brand: { select: brandSelect },
  categories: { select: { category: { select: categorySelect } } },
  attributeValues: attributeValuesSelect,
  images: { select: imageSelect, orderBy: { sortOrder: 'asc' } },
  variants: {
    select: adminVariantSelect,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.ProductSelect;

const publicListSelect = {
  id: true,
  slug: true,
  nameAr: true,
  nameFr: true,
  descriptionAr: true,
  descriptionFr: true,
  gender: true,
  isFeatured: true,
  publishedAt: true,
  brand: { select: brandSelect },
  categories: { select: { category: { select: categorySelect } } },
  attributeValues: attributeValuesSelect,
  images: { select: imageSelect, orderBy: { sortOrder: 'asc' } },
  variants: {
    where: { isActive: true },
    select: variantSelect,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.ProductSelect;

const adminProductSelect = {
  ...adminListSelect,
  images: detailImages,
} satisfies Prisma.ProductSelect;
const publicProductSelect = {
  ...publicListSelect,
  images: detailImages,
} satisfies Prisma.ProductSelect;

// List rows are the narrower shape; detail rows add `images[].variantId` and pass through as is.
type AdminProductRow = Prisma.ProductGetPayload<{ select: typeof adminListSelect }>;
type PublicProductRow = Prisma.ProductGetPayload<{ select: typeof publicListSelect }>;

function flattenCategories<
  T extends { categories: { category: unknown }[]; attributeValues: { attributeValue: unknown }[] },
>(row: T) {
  const { categories, attributeValues, ...rest } = row;
  return {
    ...rest,
    categories: categories.map((c) => c.category),
    attributeValues: attributeValues.map((a) => a.attributeValue),
  };
}

function toAdminProduct<T extends AdminProductRow>(row: T) {
  return flattenCategories(row);
}

/** Public shape adds derived `priceFrom` and `inStock` from active variants. */
function toPublicProduct<T extends PublicProductRow>(row: T) {
  const prices = row.variants.map((v) => v.price);
  const priceFrom = prices.length ? prices.reduce((min, p) => (p.lessThan(min) ? p : min)) : null;
  const inStock = row.variants.some((v) => v.stockQuantity > 0);
  return { ...flattenCategories(row), priceFrom, inStock };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function resolveSlug(
  tx: Tx,
  preferred: string | undefined,
  nameFr: string,
  excludeId?: string,
) {
  const base = preferred ?? slugify(nameFr);
  if (!base) throw AppError.badRequest('Could not derive a slug; provide one explicitly');
  const taken = await tx.product.findFirst({
    where: { slug: base, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    select: { id: true },
  });
  if (!taken) return base;
  if (preferred) throw AppError.conflict(`Slug "${preferred}" is already in use`);
  for (let i = 2; i < 100; i++) {
    const candidate = `${base}-${i}`;
    const exists = await tx.product.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  throw AppError.conflict('Could not find a free slug');
}

async function assertBrandExists(tx: Tx, brandId: string | null | undefined) {
  if (!brandId) return;
  const brand = await tx.brand.findUnique({ where: { id: brandId }, select: { id: true } });
  if (!brand)
    throw AppError.badRequest('Unknown brandId', [{ path: 'brandId', message: 'Brand not found' }]);
}

async function assertCategoriesExist(tx: Tx, categoryIds: string[]) {
  const unique = [...new Set(categoryIds)];
  if (unique.length === 0) return unique;
  const found = await tx.category.findMany({ where: { id: { in: unique } }, select: { id: true } });
  if (found.length !== unique.length) {
    throw AppError.badRequest('Unknown categoryIds', [
      { path: 'categoryIds', message: 'One or more categories not found' },
    ]);
  }
  return unique;
}

/** SKUs must be unique among SKUs and must not equal another variant's barcode (D-043). */
async function assertSkusFree(tx: Tx, skus: string[], excludeVariantId?: string) {
  await lockCodes(tx);
  const duplicatesInInput = skus.filter((s, i) => skus.indexOf(s) !== i);
  if (duplicatesInInput.length) {
    throw AppError.badRequest('Duplicate SKUs in request', [
      { path: 'variants', message: `Duplicate SKU: ${duplicatesInInput[0]}` },
    ]);
  }
  const clash = await tx.productVariant.findFirst({
    where: { sku: { in: skus }, ...(excludeVariantId ? { NOT: { id: excludeVariantId } } : {}) },
    select: { sku: true },
  });
  if (clash) throw AppError.conflict(`SKU "${clash.sku}" is already in use`);
  await assertSkusNotBarcodes(tx, skus, excludeVariantId);
}

/**
 * Normalized barcodes of variants being created, checked together: valid, no duplicate in the
 * request, none equal to another new variant's SKU, none already used (D-043).
 */
async function prepareNewBarcodes(
  tx: Tx,
  variants: VariantInput[],
  product: { nameFr: string; nameAr: string },
) {
  const perVariant = variants.map((v) => normalizeList(v.barcodes ?? []));
  normalizeList(perVariant.flat());
  for (const [i, codes] of perVariant.entries()) {
    for (const code of codes) {
      const other = variants.find(
        (v, j) =>
          j !== i && [code, code.replace(/^0(?=[0-9]{12}$)/, '')].includes(v.sku.toUpperCase()),
      );
      if (other) {
        throw barcodeInUse(code, {
          sku: other.sku,
          productNameFr: product.nameFr,
          productNameAr: product.nameAr,
        });
      }
    }
  }
  await assertBarcodesFree(tx, perVariant.flat());
  return perVariant;
}

/** A unique violation raised by a barcode insert becomes a 409, never a 500. */
function rethrowBarcodeRace(err: unknown): never {
  if (isUniqueViolation(err)) {
    throw AppError.conflict('A SKU or barcode was taken by another save; reload and try again');
  }
  throw err;
}

/** Ensures exactly one default among the product's variants, preferring `preferredId` when given. */
async function normalizeDefaultVariant(tx: Tx, productId: string, preferredId?: string) {
  const variants = await tx.productVariant.findMany({
    where: { productId },
    select: { id: true, isDefault: true, isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  if (variants.length === 0) return;
  const chosen =
    (preferredId && variants.find((v) => v.id === preferredId)) ||
    variants.find((v) => v.isDefault && v.isActive) ||
    variants.find((v) => v.isActive) ||
    variants[0]!;
  await tx.productVariant.updateMany({
    where: { productId, NOT: { id: chosen.id } },
    data: { isDefault: false },
  });
  await tx.productVariant.update({ where: { id: chosen.id }, data: { isDefault: true } });
}

// ---------------------------------------------------------------------------
// Attribute values (D-027)
// ---------------------------------------------------------------------------

const GENDER_ATTRIBUTE = 'gender';
const GENDER_VALUE: Record<Gender, string> = { MEN: 'men', WOMEN: 'women', UNISEX: 'unisex' };

/** Checks the ids exist and that single-value attributes receive at most one value. */
async function loadAttributeValues(tx: Tx, ids: string[]) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const values = await tx.attributeValue.findMany({
    where: { id: { in: unique } },
    select: {
      id: true,
      slug: true,
      attribute: { select: { id: true, slug: true, name: true, allowMultiple: true } },
    },
  });
  if (values.length !== unique.length) {
    throw AppError.badRequest('Unknown attributeValueIds', [
      { path: 'attributeValueIds', message: 'One or more attribute values not found' },
    ]);
  }
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v.attribute.id) && !v.attribute.allowMultiple) {
      throw AppError.badRequest(`Only one value is allowed for ${v.attribute.name}`, [
        { path: 'attributeValueIds', message: `Only one ${v.attribute.slug} value is allowed` },
      ]);
    }
    seen.add(v.attribute.id);
  }
  return values;
}

/**
 * The legacy `products.gender` column follows the Gender attribute: a single Men or Women value maps
 * across, any other selection (Unisex, Kids, several) is UNISEX. Undefined when no Gender value is set.
 */
function legacyGender(values: Awaited<ReturnType<typeof loadAttributeValues>>): Gender | undefined {
  const slugs = values.filter((v) => v.attribute.slug === GENDER_ATTRIBUTE).map((v) => v.slug);
  if (slugs.length === 0) return undefined;
  if (slugs.length === 1 && slugs[0] === 'men') return 'MEN';
  if (slugs.length === 1 && slugs[0] === 'women') return 'WOMEN';
  return 'UNISEX';
}

/** The Gender attribute value matching a legacy gender, for clients that still send `gender` only. */
async function genderValueIds(tx: Tx, gender: Gender) {
  const value = await tx.attributeValue.findFirst({
    where: { slug: GENDER_VALUE[gender], attribute: { slug: GENDER_ATTRIBUTE } },
    select: { id: true },
  });
  return value ? [value.id] : [];
}

/** Replaces the product's attribute values, or only those of one attribute when `attributeSlug` is set. */
async function replaceAttributeValues(
  tx: Tx,
  productId: string,
  valueIds: string[],
  attributeSlug?: string,
) {
  await tx.productAttributeValue.deleteMany({
    where: {
      productId,
      ...(attributeSlug ? { attributeValue: { attribute: { slug: attributeSlug } } } : {}),
    },
  });
  if (valueIds.length) {
    await tx.productAttributeValue.createMany({
      data: valueIds.map((attributeValueId) => ({ productId, attributeValueId })),
    });
  }
}

function variantData(
  { barcodes: _barcodes, ...input }: VariantInput,
  codes: string[] = [],
  actorId?: string,
) {
  return {
    ...input,
    price: decimal(input.price),
    ...(codes.length
      ? { barcodes: { create: codes.map((code) => ({ code, createdById: actorId ?? null })) } }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

/** Most products that can be featured at once; the home "Sélection" shows up to 8 (D-038, D-039). */
export const MAX_FEATURED_PRODUCTS = 8;
/** Advisory lock key that serialises featuring, so two saves cannot both take the last slot. */
const FEATURED_LOCK_KEY = 7_039_001;

/** Refuses to feature one more product once MAX_FEATURED_PRODUCTS are featured (409). */
async function assertFeaturedSlot(tx: Prisma.TransactionClient) {
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${FEATURED_LOCK_KEY})`);
  const featured = await tx.product.count({ where: { isFeatured: true } });
  if (featured >= MAX_FEATURED_PRODUCTS) {
    throw new AppError(
      409,
      'FEATURED_LIMIT',
      `At most ${MAX_FEATURED_PRODUCTS} products can be featured`,
      { max: MAX_FEATURED_PRODUCTS },
    );
  }
}

/**
 * Admin product search: product name (FR/AR), variant SKU, or a variant barcode (D-043). A barcode
 * matches partially as typed (spaces ignored) or exactly once normalized, so a scan, AZERTY input,
 * Arabic digits or the 12-digit UPC form of a stored EAN-13 all find the product.
 */
function adminSearchConditions(search: string): Prisma.ProductWhereInput[] {
  const typed = search.replace(/\s+/g, '').toUpperCase();
  const scanned = normalizeBarcode(search);
  const codes = [...new Set([typed, ...(scanned.ok ? [scanned.code] : [])])].filter(Boolean);
  return [
    { nameFr: { contains: search, mode: 'insensitive' } },
    { nameAr: { contains: search, mode: 'insensitive' } },
    { variants: { some: { sku: { contains: search, mode: 'insensitive' } } } },
    ...(scanned.ok
      ? [{ variants: { some: { sku: { equals: scanned.code, mode: 'insensitive' as const } } } }]
      : []),
    ...codes.map((code) => ({
      variants: { some: { barcodes: { some: { code: { contains: code } } } } },
    })),
  ];
}

export async function listAdmin(query: AdminListProductsQuery) {
  const where: Prisma.ProductWhereInput = {
    ...(query.isPublished !== undefined ? { isPublished: query.isPublished } : {}),
    ...(query.isFeatured !== undefined ? { isFeatured: query.isFeatured } : {}),
    ...(query.brandId ? { brandId: query.brandId } : {}),
    ...(query.categoryId ? { categories: { some: { categoryId: query.categoryId } } } : {}),
    ...(query.search ? { OR: adminSearchConditions(query.search) } : {}),
  };
  const [rows, total, featured] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      select: adminListSelect,
      orderBy: { createdAt: 'desc' },
      ...paginate(query),
    }),
    prisma.product.count({ where }),
    prisma.product.count({ where: { isFeatured: true } }),
  ]);
  return {
    products: rows.map(toAdminProduct),
    meta: pageMeta(query, total),
    featured: { count: featured, max: MAX_FEATURED_PRODUCTS },
  };
}

export async function getAdmin(id: string) {
  const row = await prisma.product.findUnique({ where: { id }, select: adminProductSelect });
  if (!row) throw AppError.notFound('Product not found');
  return toAdminProduct(row);
}

export async function create(input: CreateProductInput, actorId?: string) {
  return prisma
    .$transaction(async (tx) => {
      const { variants, categoryIds, attributeValueIds, slug: preferredSlug, ...fields } = input;
      const slug = await resolveSlug(tx, preferredSlug, fields.nameFr);
      await assertBrandExists(tx, fields.brandId);
      if (fields.isFeatured) await assertFeaturedSlot(tx);
      const categories = await assertCategoriesExist(tx, categoryIds);
      const values = attributeValueIds ? await loadAttributeValues(tx, attributeValueIds) : [];
      const gender = legacyGender(values) ?? fields.gender;
      const valueIds = attributeValueIds
        ? values.map((v) => v.id)
        : await genderValueIds(tx, fields.gender);
      await assertSkusFree(
        tx,
        variants.map((v) => v.sku),
      );
      const barcodes = await prepareNewBarcodes(tx, variants, fields);
      // Variants are listed by (sortOrder, createdAt). Rows created in one transaction share
      // now(), so equal sortOrders would come back in any order: stamp them 1 ms apart to keep
      // the order the admin entered them in.
      const createdBase = Date.now();

      const product = await tx.product.create({
        data: {
          ...fields,
          gender,
          slug,
          categories: { create: categories.map((categoryId) => ({ categoryId })) },
          attributeValues: { create: valueIds.map((attributeValueId) => ({ attributeValueId })) },
          variants: {
            create: variants.map((v, i) => ({
              ...variantData(v, barcodes[i], actorId),
              createdAt: new Date(createdBase + i),
            })),
          },
        },
        select: { id: true },
      });
      const preferredDefault = variants.findIndex((v) => v.isDefault);
      const created = await tx.productVariant.findMany({
        where: { productId: product.id },
        select: { id: true, sku: true },
      });
      const preferredId =
        preferredDefault >= 0
          ? created.find((c) => c.sku === variants[preferredDefault]!.sku)?.id
          : undefined;
      await normalizeDefaultVariant(tx, product.id, preferredId);

      const row = await tx.product.findUniqueOrThrow({
        where: { id: product.id },
        select: adminProductSelect,
      });
      return toAdminProduct(row);
    })
    .catch(rethrowBarcodeRace);
}

export async function update(id: string, input: UpdateProductInput) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.product.findUnique({
      where: { id },
      select: {
        id: true,
        nameFr: true,
        isPublished: true,
        isFeatured: true,
        _count: { select: { variants: { where: { isActive: true } } } },
      },
    });
    if (!existing) throw AppError.notFound('Product not found');

    const { categoryIds, attributeValueIds, slug: preferredSlug, isPublished, ...fields } = input;
    const slug = preferredSlug
      ? await resolveSlug(tx, preferredSlug, existing.nameFr, id)
      : undefined;
    await assertBrandExists(tx, fields.brandId);
    // Only a product becoming featured needs a free slot; editing a featured one never does.
    if (fields.isFeatured === true && !existing.isFeatured) await assertFeaturedSlot(tx);

    if (isPublished === true && !existing.isPublished && existing._count.variants === 0) {
      throw AppError.conflict('Cannot publish a product without an active variant');
    }

    if (categoryIds) {
      const categories = await assertCategoriesExist(tx, categoryIds);
      await tx.productCategory.deleteMany({ where: { productId: id } });
      if (categories.length) {
        await tx.productCategory.createMany({
          data: categories.map((categoryId) => ({ productId: id, categoryId })),
        });
      }
    }

    if (attributeValueIds) {
      const values = await loadAttributeValues(tx, attributeValueIds);
      await replaceAttributeValues(
        tx,
        id,
        values.map((v) => v.id),
      );
      fields.gender = legacyGender(values) ?? fields.gender;
    } else if (fields.gender) {
      await replaceAttributeValues(
        tx,
        id,
        await genderValueIds(tx, fields.gender),
        GENDER_ATTRIBUTE,
      );
    }

    const row = await tx.product.update({
      where: { id },
      data: {
        ...fields,
        ...(slug ? { slug } : {}),
        ...(isPublished !== undefined
          ? {
              isPublished,
              publishedAt: isPublished ? (existing.isPublished ? undefined : new Date()) : null,
            }
          : {}),
      },
      select: adminProductSelect,
    });
    return toAdminProduct(row);
  });
}

/** Hard delete only when no order references the product; otherwise unpublish. */
export async function remove(id: string) {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: {
      _count: { select: { orderItems: true } },
      variants: { select: { _count: { select: { orderItems: true } } } },
    },
  });
  if (!existing) throw AppError.notFound('Product not found');
  const referenced =
    existing._count.orderItems > 0 || existing.variants.some((v) => v._count.orderItems > 0);
  if (referenced)
    throw AppError.conflict('Product appears in orders; unpublish it instead of deleting');
  await prisma.product.delete({ where: { id } });
}

export async function addVariant(productId: string, input: VariantInput, actorId?: string) {
  return prisma
    .$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true, nameFr: true, nameAr: true },
      });
      if (!product) throw AppError.notFound('Product not found');
      await assertSkusFree(tx, [input.sku]);
      const [codes] = await prepareNewBarcodes(tx, [input], product);
      const variant = await tx.productVariant.create({
        data: { ...variantData(input, codes, actorId), productId },
        select: { id: true },
      });
      await normalizeDefaultVariant(tx, productId, input.isDefault ? variant.id : undefined);
      const row = await tx.product.findUniqueOrThrow({
        where: { id: productId },
        select: adminProductSelect,
      });
      return toAdminProduct(row);
    })
    .catch(rethrowBarcodeRace);
}

export async function updateVariant(
  productId: string,
  variantId: string,
  input: UpdateVariantInput,
) {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, productId },
      select: { id: true },
    });
    if (!variant) throw AppError.notFound('Variant not found');
    if (input.sku) await assertSkusFree(tx, [input.sku], variantId);

    const { isDefault, price, ...rest } = input;
    await tx.productVariant.update({
      where: { id: variantId },
      data: { ...rest, ...(price !== undefined ? { price: decimal(price) } : {}) },
    });
    await normalizeDefaultVariant(tx, productId, isDefault ? variantId : undefined);

    const row = await tx.product.findUniqueOrThrow({
      where: { id: productId },
      select: adminProductSelect,
    });
    return toAdminProduct(row);
  });
}

/** Deletes a variant unless it is the last one or appears in an order (deactivate it instead). */
export async function removeVariant(productId: string, variantId: string) {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, productId },
      select: { id: true, _count: { select: { orderItems: true } } },
    });
    if (!variant) throw AppError.notFound('Variant not found');
    if (variant._count.orderItems > 0)
      throw AppError.conflict('Variant appears in orders; deactivate it instead');
    const total = await tx.productVariant.count({ where: { productId } });
    if (total <= 1) throw AppError.conflict('A product must keep at least one variant');
    await tx.productVariant.delete({ where: { id: variantId } });
    await normalizeDefaultVariant(tx, productId);
    const row = await tx.product.findUniqueOrThrow({
      where: { id: productId },
      select: adminProductSelect,
    });
    return toAdminProduct(row);
  });
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

/**
 * Where clause for the public catalog: published products matching the standard filters and the
 * attribute filters. `excludeAttributeId` drops one attribute's filter (for its facet counts).
 */
export function publicProductWhere(
  query: PublicProductFilters,
  attributes: ResolvedAttributeFilter[],
  excludeAttributeId?: string,
): Prisma.ProductWhereInput {
  const priceFilter: Prisma.DecimalFilter | undefined =
    query.minPrice !== undefined || query.maxPrice !== undefined
      ? {
          ...(query.minPrice !== undefined ? { gte: decimal(query.minPrice) } : {}),
          ...(query.maxPrice !== undefined ? { lte: decimal(query.maxPrice) } : {}),
        }
      : undefined;
  const attributeWhere = attributeConditions(attributes, excludeAttributeId);

  return {
    isPublished: true,
    ...(query.featured !== undefined ? { isFeatured: query.featured } : {}),
    ...(query.brand ? { brand: { slug: query.brand, isActive: true } } : {}),
    ...(query.category
      ? { categories: { some: { category: { slug: query.category, isActive: true } } } }
      : {}),
    ...(query.search
      ? {
          OR: [
            { nameFr: { contains: query.search, mode: 'insensitive' } },
            { nameAr: { contains: query.search, mode: 'insensitive' } },
            { brand: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
    ...(attributeWhere.length ? { AND: attributeWhere } : {}),
    variants: {
      some: {
        isActive: true,
        ...(priceFilter ? { price: priceFilter } : {}),
        ...(query.inStock ? { stockQuantity: { gt: 0 } } : {}),
      },
    },
  };
}

export async function listPublic(query: PublicListProductsQuery, filters: AttributeFilters = {}) {
  const where = publicProductWhere(query, await resolveAttributeFilters(filters));

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.sort === 'name_asc'
      ? [{ nameFr: 'asc' }]
      : [{ publishedAt: 'desc' }, { createdAt: 'desc' }];

  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({ where, select: publicListSelect, orderBy, ...paginate(query) }),
    prisma.product.count({ where }),
  ]);

  let products = rows.map(toPublicProduct);
  // Price sorting uses the derived "from" price, so it is applied within the page.
  if (query.sort === 'price_asc' || query.sort === 'price_desc') {
    const dir = query.sort === 'price_asc' ? 1 : -1;
    products = products.sort((a, b) =>
      a.priceFrom && b.priceFrom ? a.priceFrom.comparedTo(b.priceFrom) * dir : 0,
    );
  }
  return { products, meta: pageMeta(query, total) };
}

export async function getPublicBySlug(slug: string) {
  const row = await prisma.product.findFirst({
    where: { slug, isPublished: true },
    select: publicProductSelect,
  });
  if (!row) throw AppError.notFound('Product not found');
  return toPublicProduct(row);
}

-- CreateTable
CREATE TABLE "variant_barcodes" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "variant_barcodes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "variant_barcodes_code_key" ON "variant_barcodes"("code");

-- CreateIndex
CREATE INDEX "variant_barcodes_variantId_idx" ON "variant_barcodes"("variantId");

-- AddForeignKey
ALTER TABLE "variant_barcodes" ADD CONSTRAINT "variant_barcodes_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variant_barcodes" ADD CONSTRAINT "variant_barcodes_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Data step (D-040): COPY, never move, every existing SKU made only of digits, 8/12/13/14 long,
-- with a valid GS1 check digit, into variant_barcodes, normalized like lib/barcode.ts (12 digits
-- are padded to 13). SKUs are not changed. A code equal to another variant's SKU is skipped, and
-- of two SKUs that normalize to the same code the first one wins. `barcodes.test.ts` runs the
-- block between the markers inside a rolled-back transaction.
-- barcode-data-step:begin
WITH "candidates" AS (
  SELECT v."id" AS "variantId",
         CASE WHEN length(v."sku") = 12 THEN '0' || v."sku" ELSE v."sku" END AS "code"
  FROM "product_variants" v
  WHERE v."sku" ~ '^[0-9]+$' AND length(v."sku") IN (8, 12, 13, 14)
),
"valid" AS (
  SELECT c."variantId", c."code"
  FROM "candidates" c
  WHERE (10 - (
          SELECT sum(substr(c."code", i, 1)::int
                     * CASE WHEN (length(c."code") - i) % 2 = 1 THEN 3 ELSE 1 END)
          FROM generate_series(1, length(c."code") - 1) AS i
        ) % 10) % 10 = right(c."code", 1)::int
)
INSERT INTO "variant_barcodes" ("id", "variantId", "code")
SELECT 'vb' || md5(v."variantId" || ':' || v."code"), v."variantId", v."code"
FROM "valid" v
WHERE NOT EXISTS (
  SELECT 1 FROM "product_variants" o WHERE o."sku" = v."code" AND o."id" <> v."variantId"
)
ON CONFLICT ("code") DO NOTHING;
-- barcode-data-step:end

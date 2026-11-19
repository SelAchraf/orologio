-- AlterEnum
ALTER TYPE "DeliveryType" ADD VALUE 'IN_STORE';

-- AlterEnum
BEGIN;
CREATE TYPE "OrderSource_new" AS ENUM ('WEBSITE', 'BOUTIQUE');
ALTER TABLE "orders" ALTER COLUMN "source" TYPE "OrderSource_new" USING ("source"::text::"OrderSource_new");
ALTER TYPE "OrderSource" RENAME TO "OrderSource_old";
ALTER TYPE "OrderSource_new" RENAME TO "OrderSource";
DROP TYPE "public"."OrderSource_old";
COMMIT;

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentMethod" ADD VALUE 'CASH';
ALTER TYPE "PaymentMethod" ADD VALUE 'CARD';

-- AlterEnum
ALTER TYPE "StockMovementType" ADD VALUE 'BOUTIQUE_SALE';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ALTER COLUMN "customerName" DROP NOT NULL,
ALTER COLUMN "customerPhone" DROP NOT NULL,
ALTER COLUMN "wilayaCode" DROP NOT NULL,
ALTER COLUMN "wilayaName" DROP NOT NULL,
ALTER COLUMN "commune" DROP NOT NULL,
ALTER COLUMN "address" DROP NOT NULL;


-- D-034 invariants (Prisma does not model CHECK constraints; they live only in this migration).
-- Compared as text: enum values added above are not usable inside the same transaction.
-- Website orders keep every customer and delivery snapshot.
ALTER TABLE "orders" ADD CONSTRAINT "orders_website_delivery_check" CHECK (
  "source"::text <> 'WEBSITE' OR (
    "customerName" IS NOT NULL AND "customerPhone" IS NOT NULL AND "wilayaCode" IS NOT NULL
    AND "wilayaName" IS NOT NULL AND "commune" IS NOT NULL AND "address" IS NOT NULL
  )
);
-- Boutique sales, and only they, are handed over in store.
ALTER TABLE "orders" ADD CONSTRAINT "orders_in_store_check" CHECK (
  ("source"::text = 'BOUTIQUE') = ("deliveryType"::text = 'IN_STORE')
);
-- A discount is never negative and never exceeds the subtotal.
ALTER TABLE "orders" ADD CONSTRAINT "orders_discount_check" CHECK (
  "discount" >= 0 AND "discount" <= "subtotal"
);

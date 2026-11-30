-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "communeCode" INTEGER;

-- D-051: a website order needs an address only for home delivery; a stop-desk parcel is collected
-- at the carrier's point. Replaces the D-034 constraint (20261119150000_sales_channels_boutique).
ALTER TABLE "orders" DROP CONSTRAINT "orders_website_delivery_check";
ALTER TABLE "orders" ADD CONSTRAINT "orders_website_delivery_check" CHECK (
  "source"::text <> 'WEBSITE' OR (
    "customerName" IS NOT NULL AND "customerPhone" IS NOT NULL AND "wilayaCode" IS NOT NULL
    AND "wilayaName" IS NOT NULL AND "commune" IS NOT NULL
    AND ("deliveryType"::text <> 'HOME' OR "address" IS NOT NULL)
  )
);

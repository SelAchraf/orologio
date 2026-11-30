-- D-051 amended (owner request, 2026-11-30): the detailed address is optional, also for home
-- delivery. Replaces the constraint of 20261130083944_checkout_commune_code_conditional_address.
ALTER TABLE "orders" DROP CONSTRAINT "orders_website_delivery_check";
ALTER TABLE "orders" ADD CONSTRAINT "orders_website_delivery_check" CHECK (
  "source"::text <> 'WEBSITE' OR (
    "customerName" IS NOT NULL AND "customerPhone" IS NOT NULL AND "wilayaCode" IS NOT NULL
    AND "wilayaName" IS NOT NULL AND "commune" IS NOT NULL
  )
);

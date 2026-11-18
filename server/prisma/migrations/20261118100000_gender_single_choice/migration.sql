-- Gender becomes a single-choice attribute (owner request, 2026-11-18; amends D-027, which
-- seeded it multi-choice). Same rule as the admin API: refuse while a product still holds
-- several Gender values, so no product is left with two genders under a single-choice attribute.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "product_attribute_values" pav
    JOIN "attribute_values" av ON av."id" = pav."attribute_value_id"
    JOIN "attributes" a ON a."id" = av."attribute_id"
    WHERE a."slug" = 'gender'
    GROUP BY pav."product_id"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Some products have several Gender values; keep one value per product, then deploy again.';
  END IF;
END $$;

UPDATE "attributes"
SET "allow_multiple" = false, "updated_at" = CURRENT_TIMESTAMP
WHERE "slug" = 'gender';

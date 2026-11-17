-- CreateTable
CREATE TABLE "attributes" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "allow_multiple" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribute_values" (
    "id" TEXT NOT NULL,
    "attribute_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "label_ar" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attribute_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_attribute_values" (
    "product_id" TEXT NOT NULL,
    "attribute_value_id" TEXT NOT NULL,

    CONSTRAINT "product_attribute_values_pkey" PRIMARY KEY ("product_id","attribute_value_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "attributes_slug_key" ON "attributes"("slug");

-- CreateIndex
CREATE INDEX "attribute_values_attribute_id_sort_order_idx" ON "attribute_values"("attribute_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "attribute_values_attribute_id_slug_key" ON "attribute_values"("attribute_id", "slug");

-- CreateIndex
CREATE INDEX "product_attribute_values_attribute_value_id_product_id_idx" ON "product_attribute_values"("attribute_value_id", "product_id");

-- AddForeignKey
ALTER TABLE "attribute_values" ADD CONSTRAINT "attribute_values_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attributes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attribute_values" ADD CONSTRAINT "product_attribute_values_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attribute_values" ADD CONSTRAINT "product_attribute_values_attribute_value_id_fkey" FOREIGN KEY ("attribute_value_id") REFERENCES "attribute_values"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Seed: the store's standard watch attributes (D-027). Fixed ids keep the seed idempotent and
-- let the backfill below reference the Gender values. `name`/`label` are French, `*_ar` Arabic.
-- ---------------------------------------------------------------------------

INSERT INTO "attributes" ("id", "slug", "name", "name_ar", "allow_multiple", "sort_order", "updated_at") VALUES
  ('attr_gender',           'gender',           'Genre',              'الجنس',          true,  0, CURRENT_TIMESTAMP),
  ('attr_movement',         'movement',         'Mouvement',          'الحركة',         false, 1, CURRENT_TIMESTAMP),
  ('attr_display',          'display',          'Affichage',          'نوع العرض',      false, 2, CURRENT_TIMESTAMP),
  ('attr_strap',            'strap',            'Bracelet',           'السوار',         false, 3, CURRENT_TIMESTAMP),
  ('attr_case_size',        'case-size',        'Taille du boîtier',  'حجم العلبة',     false, 4, CURRENT_TIMESTAMP),
  ('attr_water_resistance', 'water-resistance', 'Étanchéité',         'مقاومة الماء',   false, 5, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "attribute_values" ("id", "attribute_id", "slug", "label", "label_ar", "sort_order", "updated_at")
SELECT v.id, a."id", v.slug, v.label, v.label_ar, v.sort_order, CURRENT_TIMESTAMP
FROM (VALUES
  ('attrval_gender_men',       'gender',           'men',             'Homme',                   'رجال',                     0),
  ('attrval_gender_women',     'gender',           'women',           'Femme',                   'نساء',                     1),
  ('attrval_gender_unisex',    'gender',           'unisex',          'Mixte',                   'للجنسين',                  2),
  ('attrval_gender_kids',      'gender',           'kids',            'Enfant',                  'أطفال',                    3),
  ('attrval_movement_auto',    'movement',         'automatic',       'Automatique',             'أوتوماتيكية',              0),
  ('attrval_movement_manual',  'movement',         'manual',          'Remontage manuel',        'تعبئة يدوية',              1),
  ('attrval_movement_quartz',  'movement',         'quartz',          'Quartz',                  'كوارتز',                   2),
  ('attrval_movement_solar',   'movement',         'solar',           'Solaire',                 'شمسية',                    3),
  ('attrval_movement_kinetic', 'movement',         'kinetic',         'Kinetic',                 'كينتيك',                   4),
  ('attrval_movement_smart',   'movement',         'smart',           'Connectée',               'ذكية',                     5),
  ('attrval_display_analog',   'display',          'analog',          'Analogique',              'عقارب',                    0),
  ('attrval_display_digital',  'display',          'digital',         'Numérique',               'رقمية',                    1),
  ('attrval_display_anadigi',  'display',          'ana-digi',        'Analogique-numérique',    'عقارب ورقمية',             2),
  ('attrval_strap_leather',    'strap',            'leather',         'Cuir',                    'جلد',                      0),
  ('attrval_strap_metal',      'strap',            'metal-bracelet',  'Bracelet métal',          'سوار معدني',               1),
  ('attrval_strap_mesh',       'strap',            'mesh',            'Maille milanaise',        'شبكي',                     2),
  ('attrval_strap_rubber',     'strap',            'rubber-silicone', 'Caoutchouc / silicone',   'مطاط / سيليكون',           3),
  ('attrval_strap_nato',       'strap',            'nato-fabric',     'NATO / tissu',            'ناتو / قماش',              4),
  ('attrval_strap_ceramic',    'strap',            'ceramic',         'Céramique',               'سيراميك',                  5),
  ('attrval_case_small',       'case-size',        'small',           'Petit (< 36 mm)',         'صغير (أقل من 36 مم)',      0),
  ('attrval_case_medium',      'case-size',        'medium',          'Moyen (36–40 mm)',        'متوسط (36–40 مم)',         1),
  ('attrval_case_large',       'case-size',        'large',           'Grand (41–44 mm)',        'كبير (41–44 مم)',          2),
  ('attrval_case_oversized',   'case-size',        'oversized',       'Très grand (45 mm et +)', 'كبير جداً (45 مم فأكثر)',  3),
  ('attrval_wr_30',            'water-resistance', '30m',             '30 m',                    '30 م',                     0),
  ('attrval_wr_50',            'water-resistance', '50m',             '50 m',                    '50 م',                     1),
  ('attrval_wr_100',           'water-resistance', '100m',            '100 m',                   '100 م',                    2),
  ('attrval_wr_200',           'water-resistance', '200m-plus',       '200 m et +',              '200 م فأكثر',              3)
) AS v(id, attribute_slug, slug, label, label_ar, sort_order)
JOIN "attributes" a ON a."slug" = v.attribute_slug
ON CONFLICT ("attribute_id", "slug") DO NOTHING;

-- Backfill: carry each product's existing gender (products.gender stays unchanged) into the Gender attribute.
INSERT INTO "product_attribute_values" ("product_id", "attribute_value_id")
SELECT p."id", av."id"
FROM "products" p
JOIN "attributes" a ON a."slug" = 'gender'
JOIN "attribute_values" av ON av."attribute_id" = a."id" AND av."slug" = LOWER(p."gender"::text)
ON CONFLICT DO NOTHING;

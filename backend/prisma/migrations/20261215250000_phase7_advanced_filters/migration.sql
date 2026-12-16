-- Fase 7: filtros avanzados de hoteles.
-- 1. Reutilizar el enum existente con el nombre de dominio actual.
ALTER TYPE "HotelPropertyType" RENAME TO "HotelAccommodationType";
ALTER TABLE "hotels" RENAME COLUMN "property_type" TO "accommodation_type";
ALTER INDEX IF EXISTS "hotels_status_property_type_idx"
  RENAME TO "hotels_status_accommodation_type_idx";

-- 2. Categoría de estrellas (independiente de la calificación de huéspedes).
ALTER TABLE "hotels" ADD COLUMN "star_category" INTEGER;
ALTER TABLE "hotels"
  ADD CONSTRAINT "hotels_star_category_check"
  CHECK ("star_category" IS NULL OR ("star_category" BETWEEN 1 AND 5));
CREATE INDEX "hotels_status_star_category_idx"
  ON "hotels"("status", "star_category");

-- 3. Catálogo normalizado de servicios y relación hotel-amenity.
CREATE TABLE "amenities" (
  "id" UUID NOT NULL,
  "code" VARCHAR(60) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "is_filterable" BOOLEAN NOT NULL DEFAULT FALSE,

  CONSTRAINT "amenities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "amenities_code_key" ON "amenities"("code");

CREATE TABLE "hotel_amenities" (
  "hotel_id" UUID NOT NULL,
  "amenity_id" UUID NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,

  CONSTRAINT "hotel_amenities_pkey" PRIMARY KEY ("hotel_id", "amenity_id")
);

CREATE INDEX "hotel_amenities_amenity_id_idx" ON "hotel_amenities"("amenity_id");

ALTER TABLE "hotel_amenities"
  ADD CONSTRAINT "hotel_amenities_hotel_id_fkey"
  FOREIGN KEY ("hotel_id") REFERENCES "hotels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "hotel_amenities"
  ADD CONSTRAINT "hotel_amenities_amenity_id_fkey"
  FOREIGN KEY ("amenity_id") REFERENCES "amenities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Los cinco servicios filtrables iniciales. Sus nombres conservan las
-- etiquetas usadas históricamente; la UI pública puede mostrar copy propio.
INSERT INTO "amenities" ("id", "code", "name", "is_filterable") VALUES
  (gen_random_uuid(), 'WIFI', 'Wi-Fi', TRUE),
  (gen_random_uuid(), 'POOL', 'Piscina', TRUE),
  (gen_random_uuid(), 'BREAKFAST', 'Desayuno', TRUE),
  (gen_random_uuid(), 'PARKING', 'Estacionamiento', TRUE),
  (gen_random_uuid(), 'AIR_CONDITIONING', 'Aire acondicionado', TRUE)
ON CONFLICT ("code") DO NOTHING;

-- 5. Mapa de etiquetas históricas a códigos estables. Las etiquetas no
-- reconocidas se conservan con un código LEGACY_<hash> y quedan no filtrables.
CREATE TEMP TABLE "_phase7_amenity_map" (
  "label_key" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "is_filterable" BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO "_phase7_amenity_map" ("label_key", "code", "is_filterable") VALUES
  ('wi-fi', 'WIFI', TRUE),
  ('wifi', 'WIFI', TRUE),
  ('piscina', 'POOL', TRUE),
  ('alberca', 'POOL', TRUE),
  ('desayuno', 'BREAKFAST', TRUE),
  ('desayuno incluido', 'BREAKFAST', TRUE),
  ('estacionamiento', 'PARKING', TRUE),
  ('parqueadero', 'PARKING', TRUE),
  ('parking', 'PARKING', TRUE),
  ('aire acondicionado', 'AIR_CONDITIONING', TRUE),
  ('restaurante', 'RESTAURANT', FALSE),
  ('bar', 'BAR', FALSE),
  ('cocina', 'KITCHEN', FALSE),
  ('gimnasio', 'GYM', FALSE),
  ('lavanderia', 'LAUNDRY', FALSE),
  ('spa', 'SPA', FALSE),
  ('playa', 'BEACH', FALSE),
  ('zona infantil', 'KIDS_ZONE', FALSE),
  ('cafeteria', 'CAFETERIA', FALSE),
  ('zona de fogata', 'FIRE_PIT', FALSE);

CREATE TEMP TABLE "_phase7_hotel_legacy_amenities" AS
SELECT
  h."id" AS hotel_id,
  trim(u."label") AS name,
  lower(translate(trim(u."label"), 'áéíóúüñ', 'aeiouun')) AS label_key,
  (u."ordinality" - 1)::int AS sort_order
FROM "hotels" h
CROSS JOIN LATERAL unnest(h."amenities") WITH ORDINALITY AS u("label", "ordinality")
WHERE trim(u."label") <> '';

-- 6. Crear en el catálogo una entrada por cada etiqueta histórica distinta.
INSERT INTO "amenities" ("id", "code", "name", "is_filterable")
SELECT
  gen_random_uuid(),
  COALESCE(m."code", 'LEGACY_' || upper(substr(md5(l."label_key"), 1, 12))),
  l."name",
  COALESCE(m."is_filterable", FALSE)
FROM (
  SELECT DISTINCT ON ("label_key") "label_key", "name"
  FROM "_phase7_hotel_legacy_amenities"
  ORDER BY "label_key", "name"
) l
LEFT JOIN "_phase7_amenity_map" m ON m."label_key" = l."label_key"
ON CONFLICT ("code") DO NOTHING;

-- 7. Poblar la relación con el orden original de las amenidades de cada hotel.
WITH mapped AS (
  SELECT
    hla."hotel_id",
    hla."sort_order",
    COALESCE(m."code", 'LEGACY_' || upper(substr(md5(hla."label_key"), 1, 12))) AS code
  FROM "_phase7_hotel_legacy_amenities" hla
  LEFT JOIN "_phase7_amenity_map" m ON m."label_key" = hla."label_key"
)
INSERT INTO "hotel_amenities" ("hotel_id", "amenity_id", "sort_order")
SELECT DISTINCT ON (mapped."hotel_id", a."id")
  mapped."hotel_id",
  a."id",
  mapped."sort_order"
FROM mapped
JOIN "amenities" a ON a."code" = mapped.code
ORDER BY mapped."hotel_id", a."id", mapped."sort_order"
ON CONFLICT ("hotel_id", "amenity_id") DO NOTHING;

-- 8. No borrar la columna histórica si alguna etiqueta no quedó catalogada.
DO $$
DECLARE
  missing integer;
BEGIN
  WITH mapped AS (
    SELECT
      hla."hotel_id",
      hla."sort_order",
      COALESCE(m."code", 'LEGACY_' || upper(substr(md5(hla."label_key"), 1, 12))) AS code
    FROM "_phase7_hotel_legacy_amenities" hla
    LEFT JOIN "_phase7_amenity_map" m ON m."label_key" = hla."label_key"
  )
  SELECT count(*) INTO missing
  FROM mapped
  LEFT JOIN "amenities" a ON a."code" = mapped.code
  WHERE a."id" IS NULL;

  IF missing > 0 THEN
    RAISE EXCEPTION 'Fase 7: % etiquetas de amenidades no tienen registro en el catálogo', missing;
  END IF;

  SELECT count(*) INTO missing
  FROM "_phase7_hotel_legacy_amenities" hla
  LEFT JOIN "_phase7_amenity_map" m ON m."label_key" = hla."label_key"
  JOIN "amenities" a
    ON a."code" = COALESCE(m."code", 'LEGACY_' || upper(substr(md5(hla."label_key"), 1, 12)))
  LEFT JOIN "hotel_amenities" ha
    ON ha."hotel_id" = hla."hotel_id" AND ha."amenity_id" = a."id"
  WHERE ha."hotel_id" IS NULL;

  IF missing > 0 THEN
    RAISE EXCEPTION 'Fase 7: % amenidades de hotel no fueron migradas a HotelAmenity', missing;
  END IF;
END $$;

-- 9. Recién ahora se elimina la fuente antigua.
ALTER TABLE "hotels" DROP COLUMN "amenities";

DROP TABLE "_phase7_hotel_legacy_amenities";
DROP TABLE "_phase7_amenity_map";

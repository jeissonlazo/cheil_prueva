-- HotelPhoto: metadatos de fotografías almacenadas en Cloudinary.
-- La tabla está vacía en este punto (todavía no existía la API de fotografías).
ALTER TABLE "hotel_photos"
  DROP COLUMN "updated_at",
  ADD COLUMN "public_id" VARCHAR(255) NOT NULL;

CREATE UNIQUE INDEX "hotel_photos_public_id_key" ON "hotel_photos"("public_id");

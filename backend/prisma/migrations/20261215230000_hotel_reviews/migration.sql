-- Fase 6: reseñas individuales de hoteles con una sola calificación por usuario.
CREATE TABLE "hotel_reviews" (
    "id" UUID NOT NULL,
    "hotel_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "hotel_reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hotel_reviews_rating_check" CHECK ("rating" BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX "hotel_reviews_hotel_id_user_id_key" ON "hotel_reviews"("hotel_id", "user_id");
CREATE INDEX "hotel_reviews_hotel_id_created_at_idx" ON "hotel_reviews"("hotel_id", "created_at");
CREATE INDEX "hotel_reviews_hotel_id_rating_idx" ON "hotel_reviews"("hotel_id", "rating");
CREATE INDEX "hotel_reviews_user_id_idx" ON "hotel_reviews"("user_id");

ALTER TABLE "hotel_reviews"
  ADD CONSTRAINT "hotel_reviews_hotel_id_fkey"
  FOREIGN KEY ("hotel_id") REFERENCES "hotels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "hotel_reviews"
  ADD CONSTRAINT "hotel_reviews_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

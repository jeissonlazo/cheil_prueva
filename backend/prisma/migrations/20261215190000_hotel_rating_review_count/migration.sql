-- Fase 5: contrato de calificación preparado para el futuro módulo de reseñas.
-- Mientras no existan reseñas, rating_avg queda NULL y review_count en 0.
ALTER TABLE "hotels"
  ADD COLUMN "rating_avg" DECIMAL(3, 2),
  ADD COLUMN "review_count" INTEGER NOT NULL DEFAULT 0;

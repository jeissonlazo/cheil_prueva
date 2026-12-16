-- Fase 6: filtros y ordenamiento por calificación sobre hoteles activos.
CREATE INDEX "hotels_status_rating_avg_idx" ON "hotels"("status", "rating_avg");

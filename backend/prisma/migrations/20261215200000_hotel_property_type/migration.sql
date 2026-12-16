-- Fase 6: tipo de alojamiento para las pestañas Hoteles / Apartamentos / Resorts / Hostales.
CREATE TYPE "HotelPropertyType" AS ENUM ('HOTEL', 'APARTMENT', 'RESORT', 'HOSTEL');

ALTER TABLE "hotels"
  ADD COLUMN "property_type" "HotelPropertyType" NOT NULL DEFAULT 'HOTEL';

CREATE INDEX "hotels_status_property_type_idx" ON "hotels"("status", "property_type");

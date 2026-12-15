-- Fase 4: tipos de habitación con estado, unidades con nuevos estados operativos y piso.

-- RoomType: RoomTypeStatus (ACTIVE/INACTIVE) reemplaza el booleano is_active.
CREATE TYPE "RoomTypeStatus" AS ENUM ('ACTIVE', 'INACTIVE');

ALTER TABLE "room_types"
  ADD COLUMN "status" "RoomTypeStatus" NOT NULL DEFAULT 'ACTIVE';

UPDATE "room_types"
SET "status" = CASE
  WHEN "is_active" THEN 'ACTIVE'::"RoomTypeStatus"
  ELSE 'INACTIVE'::"RoomTypeStatus"
END;

ALTER TABLE "room_types" DROP COLUMN "is_active";

CREATE UNIQUE INDEX "room_types_hotel_id_name_key" ON "room_types"("hotel_id", "name");
CREATE INDEX "room_types_hotel_id_status_idx" ON "room_types"("hotel_id", "status");

ALTER TABLE "room_types"
  ADD CONSTRAINT "room_types_capacity_check" CHECK ("capacity" > 0),
  ADD CONSTRAINT "room_types_base_price_check" CHECK ("base_price" >= 0);

-- RoomUnit: AVAILABLE/MAINTENANCE/INACTIVE.
CREATE TYPE "RoomUnitStatus_new" AS ENUM ('AVAILABLE', 'MAINTENANCE', 'INACTIVE');

ALTER TABLE "room_units" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "room_units"
  ALTER COLUMN "status" TYPE "RoomUnitStatus_new"
  USING (
    CASE "status"::text
      WHEN 'ACTIVE' THEN 'AVAILABLE'
      WHEN 'OUT_OF_SERVICE' THEN 'MAINTENANCE'
      ELSE 'AVAILABLE'
    END
  )::"RoomUnitStatus_new";

ALTER TABLE "room_units" ALTER COLUMN "status" SET DEFAULT 'AVAILABLE'::"RoomUnitStatus_new";

DROP TYPE "RoomUnitStatus";
ALTER TYPE "RoomUnitStatus_new" RENAME TO "RoomUnitStatus";

ALTER TABLE "room_units" ADD COLUMN "floor" INTEGER;

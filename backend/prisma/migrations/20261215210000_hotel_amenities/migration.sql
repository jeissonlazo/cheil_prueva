-- AlterTable
ALTER TABLE "hotels" ADD COLUMN "amenities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

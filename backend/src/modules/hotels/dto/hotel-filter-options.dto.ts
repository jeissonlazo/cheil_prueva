import type { HotelAccommodationType } from '../../../generated/prisma/enums.js';

export interface HotelFilterAmenityDto {
  code: string;
  name: string;
}

/** Opciones públicas para construir el panel de filtros sin valores fijos. */
export interface HotelFilterOptionsResponseDto {
  priceRange: {
    minPrice: number | null;
    maxPrice: number | null;
  };
  amenities: HotelFilterAmenityDto[];
  accommodationTypes: HotelAccommodationType[];
  starCategories: number[];
  guestScoreThresholds: number[];
}

/** Catálogo completo para administración; incluye servicios heredados. */
export interface HotelAmenityCatalogEntryDto {
  code: string;
  name: string;
  isFilterable: boolean;
}

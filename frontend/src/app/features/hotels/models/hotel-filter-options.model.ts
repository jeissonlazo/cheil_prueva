import type { HotelAccommodationType } from './hotel.model';

export interface HotelFilterAmenityOption {
  code: string;
  name: string;
}

/** Respuesta de `GET /api/v1/hotels/filter-options`. */
export interface HotelFilterOptions {
  priceRange: {
    minPrice: number | null;
    maxPrice: number | null;
  };
  amenities: HotelFilterAmenityOption[];
  accommodationTypes: HotelAccommodationType[];
  starCategories: number[];
  guestScoreThresholds: number[];
}

/** Catálogo completo para el formulario admin (servicios heredados incluidos). */
export interface HotelAmenityCatalogEntry {
  code: string;
  name: string;
  isFilterable: boolean;
}

/** Códigos que el filtro público muestra inicialmente (Fase 7). */
export const PUBLIC_AMENITY_FILTER_CODES = [
  'WIFI',
  'POOL',
  'BREAKFAST',
  'PARKING',
  'AIR_CONDITIONING',
] as const;

export type PublicAmenityFilterCode = (typeof PUBLIC_AMENITY_FILTER_CODES)[number];

export function isPublicAmenityFilterCode(
  value: string | null | undefined,
): value is PublicAmenityFilterCode {
  return (
    value === 'WIFI' ||
    value === 'POOL' ||
    value === 'BREAKFAST' ||
    value === 'PARKING' ||
    value === 'AIR_CONDITIONING'
  );
}

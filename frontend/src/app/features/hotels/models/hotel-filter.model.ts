import type { HotelAccommodationType, HotelStatus } from './hotel.model';

export type HotelSortField = 'name' | 'city' | 'createdAt' | 'rating';
export type HotelSortOrder = 'asc' | 'desc';

/** Parámetros aceptados por `GET /api/v1/hotels`. */
export interface HotelFilter {
  search?: string;
  city?: string;
  destination?: string;
  /** Filtro nuevo: varios tipos se combinan con OR. */
  accommodationTypes?: HotelAccommodationType[];
  /** @deprecated Alias legado de un único tipo. */
  propertyType?: HotelAccommodationType;
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  children?: number;
  rooms?: number;
  minRating?: number;
  maxRating?: number;
  minPrice?: number;
  maxPrice?: number;
  minStarCategory?: number;
  /** Escala normalizada 0–10; el backend la convierte a la escala 1–5. */
  minGuestScore?: number;
  /** Códigos del catálogo; todos deben estar presentes (AND). */
  amenities?: string[];
  sortBy?: HotelSortField;
  sortOrder?: HotelSortOrder;
  status?: HotelStatus;
  page?: number;
  limit?: number;
}

/** Valor que emite el componente de filtros de la administración. */
export interface HotelFiltersValue {
  search: string;
  status: HotelStatus | '';
}

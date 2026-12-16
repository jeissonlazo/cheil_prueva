import type { HotelPropertyType, HotelStatus } from './hotel.model';

export type HotelSortField = 'name' | 'city' | 'createdAt' | 'rating';
export type HotelSortOrder = 'asc' | 'desc';

/** Parámetros aceptados por `GET /api/v1/hotels`. */
export interface HotelFilter {
  search?: string;
  city?: string;
  destination?: string;
  propertyType?: HotelPropertyType;
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  children?: number;
  rooms?: number;
  minRating?: number;
  maxRating?: number;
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

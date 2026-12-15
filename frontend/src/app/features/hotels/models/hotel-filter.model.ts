import type { HotelStatus } from './hotel.model';

/** Parámetros aceptados por `GET /api/v1/hotels`. */
export interface HotelFilter {
  search?: string;
  status?: HotelStatus;
  page?: number;
  limit?: number;
}

/** Valor que emite el componente de filtros de la administración. */
export interface HotelFiltersValue {
  search: string;
  status: HotelStatus | '';
}

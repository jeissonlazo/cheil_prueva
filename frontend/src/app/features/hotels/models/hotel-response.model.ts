import type { Hotel } from './hotel.model';

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

/** Respuesta de `GET /api/v1/hotels`. */
export interface PaginatedHotelsResponse {
  items: Hotel[];
  pagination: PaginationMeta;
}

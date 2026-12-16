import type { PaginationMeta } from './hotel-response.model';

/** Autor expuesto por la API: solo su nombre, sin email ni identificadores. */
export interface HotelReviewUser {
  firstName: string;
  lastName: string;
}

/** Reseña pública de un hotel. */
export interface HotelReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: HotelReviewUser;
}

/** Reseña del usuario autenticado, usada para editar su propia calificación. */
export interface HotelReviewMine {
  id: string;
  hotelId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HotelRatingAggregate {
  ratingAvg: number | null;
  reviewCount: number;
}

export interface UpsertHotelReviewResponse {
  id: string;
  hotelId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  hotelRating: HotelRatingAggregate;
}

export interface PaginatedHotelReviewsResponse {
  items: HotelReview[];
  pagination: PaginationMeta;
}

export type HotelReviewSortBy = 'createdAt' | 'rating';
export type HotelReviewSortOrder = 'asc' | 'desc';

export interface HotelReviewQuery {
  page?: number;
  limit?: number;
  sortBy?: HotelReviewSortBy;
  sortOrder?: HotelReviewSortOrder;
}

export interface UpsertHotelReviewRequest {
  rating: number;
  comment?: string | null;
}

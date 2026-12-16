/** Autor expuesto en el listado público: solo nombre, sin email ni identificadores. */
export interface HotelReviewUserDto {
  firstName: string;
  lastName: string;
}

/** Reseña pública de un hotel. */
export interface HotelReviewItemDto {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  user: HotelReviewUserDto;
}

/** Reseña propia, usada para precargar el formulario de edición. */
export interface HotelReviewMineDto {
  id: string;
  hotelId: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface HotelRatingAggregateDto {
  ratingAvg: number | null;
  reviewCount: number;
}

/** Respuesta de crear/actualizar la reseña propia. */
export interface UpsertHotelReviewResponseDto {
  id: string;
  hotelId: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  hotelRating: HotelRatingAggregateDto;
}

export interface HotelReviewsPaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedHotelReviewsResponse {
  items: HotelReviewItemDto[];
  pagination: HotelReviewsPaginationMeta;
}

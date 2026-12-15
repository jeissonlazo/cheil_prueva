import type { HotelEntity } from '../entities/hotel.entity.js';
import type { HotelStatus } from '../../../generated/prisma/enums.js';

/** Representación pública de un hotel (nunca se expone la entidad Prisma). */
export class HotelResponseDto {
  id!: string;
  name!: string;
  description!: string | null;
  address!: string;
  city!: string;
  country!: string;
  status!: HotelStatus;
  createdAt!: Date;
  updatedAt!: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedHotelsResponse {
  items: HotelResponseDto[];
  pagination: PaginationMeta;
}

export function toHotelResponse(hotel: HotelEntity): HotelResponseDto {
  return {
    id: hotel.id,
    name: hotel.name,
    description: hotel.description,
    address: hotel.address,
    city: hotel.city,
    country: hotel.country,
    status: hotel.status,
    createdAt: hotel.createdAt,
    updatedAt: hotel.updatedAt,
  };
}

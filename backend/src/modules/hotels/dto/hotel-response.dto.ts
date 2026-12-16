import type { HotelEntity } from '../entities/hotel.entity.js';
import type {
  HotelPropertyType,
  HotelStatus,
} from '../../../generated/prisma/enums.js';

/** Representación pública de un hotel (nunca se expone la entidad Prisma). */
export class HotelResponseDto {
  id!: string;
  name!: string;
  description!: string | null;
  address!: string;
  city!: string;
  country!: string;
  propertyType!: HotelPropertyType;
  amenities!: string[];
  status!: HotelStatus;
  rating!: number | null;
  reviewCount!: number;
  primaryPhotoUrl!: string | null;
  priceFrom!: number | null;
  currency!: string | null;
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

export type HotelWithCover = HotelEntity & {
  photos?: Array<{ url: string }>;
  /** Tipo activo más económico; se ordena y recorta en la consulta. */
  roomTypes?: Array<{ basePrice: unknown; currency: string }>;
};

export function toHotelResponse(hotel: HotelWithCover): HotelResponseDto {
  const cheapestRoomType = hotel.roomTypes?.[0];

  return {
    id: hotel.id,
    name: hotel.name,
    description: hotel.description,
    address: hotel.address,
    city: hotel.city,
    country: hotel.country,
    propertyType: hotel.propertyType,
    amenities: hotel.amenities ?? [],
    status: hotel.status,
    rating:
      hotel.ratingAvg === null || hotel.ratingAvg === undefined
        ? null
        : Number(hotel.ratingAvg),
    reviewCount: hotel.reviewCount ?? 0,
    primaryPhotoUrl: hotel.photos?.[0]?.url ?? null,
    priceFrom: cheapestRoomType ? Number(cheapestRoomType.basePrice) : null,
    currency: cheapestRoomType?.currency ?? null,
    createdAt: hotel.createdAt,
    updatedAt: hotel.updatedAt,
  };
}

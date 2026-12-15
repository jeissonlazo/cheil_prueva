import type { RoomType } from '../../../generated/prisma/client.js';
import type { RoomTypeStatus } from '../../../generated/prisma/enums.js';

export interface RoomTypeResponseDto {
  id: string;
  hotelId: string;
  name: string;
  description: string | null;
  capacity: number;
  bedConfiguration: string | null;
  basePrice: number;
  currency: string;
  status: RoomTypeStatus;
  createdAt: Date;
  updatedAt: Date;
}

export function toRoomTypeResponse(roomType: RoomType): RoomTypeResponseDto {
  return {
    id: roomType.id,
    hotelId: roomType.hotelId,
    name: roomType.name,
    description: roomType.description,
    capacity: roomType.capacity,
    bedConfiguration: roomType.bedConfiguration,
    basePrice: Number(roomType.basePrice),
    currency: roomType.currency,
    status: roomType.status,
    createdAt: roomType.createdAt,
    updatedAt: roomType.updatedAt,
  };
}

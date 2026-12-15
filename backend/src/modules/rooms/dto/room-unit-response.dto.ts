import type { RoomUnit } from '../../../generated/prisma/client.js';
import type { RoomUnitStatus } from '../../../generated/prisma/enums.js';

export interface RoomUnitResponseDto {
  id: string;
  hotelId: string;
  roomTypeId: string;
  roomTypeName: string;
  roomNumber: string;
  floor: number | null;
  status: RoomUnitStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type RoomUnitWithRoomType = RoomUnit & { roomType: { name: string } };

export function toRoomUnitResponse(unit: RoomUnitWithRoomType): RoomUnitResponseDto {
  return {
    id: unit.id,
    hotelId: unit.hotelId,
    roomTypeId: unit.roomTypeId,
    roomTypeName: unit.roomType.name,
    roomNumber: unit.roomNumber,
    floor: unit.floor,
    status: unit.status,
    createdAt: unit.createdAt,
    updatedAt: unit.updatedAt,
  };
}

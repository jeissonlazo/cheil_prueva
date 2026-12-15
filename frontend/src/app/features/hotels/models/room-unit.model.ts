export type RoomUnitStatus = 'AVAILABLE' | 'MAINTENANCE' | 'INACTIVE';

export interface RoomUnit {
  id: string;
  hotelId: string;
  roomTypeId: string;
  roomTypeName: string;
  roomNumber: string;
  floor: number | null;
  status: RoomUnitStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoomUnitRequest {
  roomTypeId: string;
  roomNumber: string;
  floor?: number | null;
  status?: RoomUnitStatus;
}

export interface UpdateRoomUnitRequest {
  roomTypeId?: string;
  roomNumber?: string;
  floor?: number | null;
  status?: RoomUnitStatus;
}

export interface RoomUnitQuery {
  roomTypeId?: string;
  status?: RoomUnitStatus;
  search?: string;
}

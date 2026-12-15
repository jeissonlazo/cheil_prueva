export type RoomTypeStatus = 'ACTIVE' | 'INACTIVE';

export interface RoomType {
  id: string;
  hotelId: string;
  name: string;
  description: string | null;
  capacity: number;
  bedConfiguration: string | null;
  basePrice: number;
  currency: string;
  status: RoomTypeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoomTypeRequest {
  name: string;
  description?: string | null;
  capacity: number;
  bedConfiguration?: string | null;
  basePrice: number;
  currency?: string;
  status?: RoomTypeStatus;
}

export interface UpdateRoomTypeRequest {
  name?: string;
  description?: string | null;
  capacity?: number;
  bedConfiguration?: string | null;
  basePrice?: number;
  currency?: string;
  status?: RoomTypeStatus;
}

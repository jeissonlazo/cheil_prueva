export interface RoomAvailabilityQuery {
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms?: number;
}

export interface AvailabilityRoomType {
  roomTypeId: string;
  name: string;
  capacity: number;
  basePrice: number;
  currency: string;
  availableUnits: number;
}

export interface RoomAvailabilityResponse {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
  roomTypes: AvailabilityRoomType[];
}

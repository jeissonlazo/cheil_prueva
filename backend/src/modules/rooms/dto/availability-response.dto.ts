export interface AvailabilityRoomTypeDto {
  roomTypeId: string;
  name: string;
  capacity: number;
  basePrice: number;
  currency: string;
  availableUnits: number;
}

export interface AvailabilityResponseDto {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
  roomTypes: AvailabilityRoomTypeDto[];
}

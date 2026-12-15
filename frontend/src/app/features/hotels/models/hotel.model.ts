export type HotelStatus = 'ACTIVE' | 'INACTIVE';

export interface Hotel {
  id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  status: HotelStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateHotelRequest {
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  status?: HotelStatus;
}

export type UpdateHotelRequest = Partial<
  Pick<CreateHotelRequest, 'name' | 'description' | 'address' | 'city' | 'country'>
>;

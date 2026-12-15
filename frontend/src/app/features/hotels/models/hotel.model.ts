export type HotelStatus = 'ACTIVE' | 'INACTIVE';

export interface Hotel {
  id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  status: HotelStatus;
  rating: number | null;
  reviewCount: number;
  primaryPhotoUrl: string | null;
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

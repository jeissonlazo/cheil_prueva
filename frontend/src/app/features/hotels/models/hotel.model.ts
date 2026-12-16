export type HotelStatus = 'ACTIVE' | 'INACTIVE';
export type HotelPropertyType = 'HOTEL' | 'APARTMENT' | 'RESORT' | 'HOSTEL';

export interface HotelPropertyTypeOption {
  value: HotelPropertyType;
  label: string;
  pluralLabel: string;
}

export const HOTEL_PROPERTY_TYPE_OPTIONS: ReadonlyArray<HotelPropertyTypeOption> = [
  { value: 'HOTEL', label: 'Hotel', pluralLabel: 'Hoteles' },
  { value: 'APARTMENT', label: 'Apartamento', pluralLabel: 'Apartamentos' },
  { value: 'RESORT', label: 'Resort', pluralLabel: 'Resorts' },
  { value: 'HOSTEL', label: 'Hostal', pluralLabel: 'Hostales' },
];

export function isHotelPropertyType(
  value: string | null | undefined,
): value is HotelPropertyType {
  return (
    value === 'HOTEL' ||
    value === 'APARTMENT' ||
    value === 'RESORT' ||
    value === 'HOSTEL'
  );
}

export interface Hotel {
  id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  propertyType: HotelPropertyType;
  amenities: string[];
  status: HotelStatus;
  rating: number | null;
  reviewCount: number;
  primaryPhotoUrl: string | null;
  priceFrom: number | null;
  currency: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateHotelRequest {
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  propertyType?: HotelPropertyType;
  amenities?: string[];
  status?: HotelStatus;
}

export type UpdateHotelRequest = Partial<
  Pick<
    CreateHotelRequest,
    'name' | 'description' | 'address' | 'city' | 'country' | 'propertyType' | 'amenities'
  >
>;

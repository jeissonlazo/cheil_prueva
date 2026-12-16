export type HotelStatus = 'ACTIVE' | 'INACTIVE';
export type HotelAccommodationType = 'HOTEL' | 'APARTMENT' | 'RESORT' | 'HOSTEL';

/** @deprecated Usa `HotelAccommodationType`. Se conserva por compatibilidad. */
export type HotelPropertyType = HotelAccommodationType;

export interface HotelAccommodationTypeOption {
  value: HotelAccommodationType;
  label: string;
  pluralLabel: string;
}

/** @deprecated Usa `HotelAccommodationTypeOption`. */
export type HotelPropertyTypeOption = HotelAccommodationTypeOption;

export const HOTEL_ACCOMMODATION_TYPE_OPTIONS: ReadonlyArray<HotelAccommodationTypeOption> = [
  { value: 'HOTEL', label: 'Hotel', pluralLabel: 'Hoteles' },
  { value: 'APARTMENT', label: 'Apartamento', pluralLabel: 'Apartamentos' },
  { value: 'RESORT', label: 'Resort', pluralLabel: 'Resorts' },
  { value: 'HOSTEL', label: 'Hostal', pluralLabel: 'Hostales' },
];

/** @deprecated Usa `HOTEL_ACCOMMODATION_TYPE_OPTIONS`. */
export const HOTEL_PROPERTY_TYPE_OPTIONS = HOTEL_ACCOMMODATION_TYPE_OPTIONS;

export function isHotelAccommodationType(
  value: string | null | undefined,
): value is HotelAccommodationType {
  return (
    value === 'HOTEL' ||
    value === 'APARTMENT' ||
    value === 'RESORT' ||
    value === 'HOSTEL'
  );
}

/** @deprecated Usa `isHotelAccommodationType`. */
export const isHotelPropertyType = isHotelAccommodationType;

export interface Hotel {
  id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  accommodationType: HotelAccommodationType;
  /** Alias legado que el backend sigue devolviendo. */
  propertyType?: HotelAccommodationType;
  starCategory: number | null;
  amenities: string[];
  amenityCodes: string[];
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
  accommodationType?: HotelAccommodationType;
  starCategory?: number | null;
  amenityCodes?: string[];
  /** @deprecated Usa `accommodationType`. */
  propertyType?: HotelAccommodationType;
  /** @deprecated Usa `amenityCodes`. */
  amenities?: string[];
  status?: HotelStatus;
}

export type UpdateHotelRequest = Partial<
  Pick<
    CreateHotelRequest,
    | 'name'
    | 'description'
    | 'address'
    | 'city'
    | 'country'
    | 'accommodationType'
    | 'starCategory'
    | 'amenityCodes'
    | 'propertyType'
    | 'amenities'
  >
>;

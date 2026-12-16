import type { HotelFilter, HotelSortField, HotelSortOrder } from '../../../hotels/models/hotel-filter.model';
import {
  isHotelAccommodationType,
  type HotelAccommodationType,
  type HotelPropertyType,
} from '../../../hotels/models/hotel.model';
import { isPublicAmenityFilterCode } from '../../../hotels/models/hotel-filter-options.model';
import { parseApiDate, toApiDate } from '../../../../shared/utils/date.util';

export type HotelCatalogSort =
  | 'name_asc'
  | 'name_desc'
  | 'city_asc'
  | 'city_desc'
  | 'rating_desc'
  | 'rating_asc'
  | 'recent';

/** Criterios de la barra superior. La portada elige un tipo; el catálogo usa el panel. */
export interface HotelSearchCriteria {
  destination: string;
  propertyType: HotelPropertyType;
  /** Fechas en formato YYYY-MM-DD; vacías si no se filtra por fechas. */
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
}

export interface HotelCatalogFiltersValue {
  destination: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
  sort: HotelCatalogSort;
  accommodationTypes: HotelAccommodationType[];
  minPrice: number | null;
  maxPrice: number | null;
  minStarCategory: number | null;
  minGuestScore: number | null;
  amenities: string[];
  /** Filtros legados conservados en la URL y en la API. */
  minRating: number | null;
  maxRating: number | null;
}

/** Subconjunto que controla el panel lateral. */
export type HotelAdvancedFiltersValue = Pick<
  HotelCatalogFiltersValue,
  | 'accommodationTypes'
  | 'minPrice'
  | 'maxPrice'
  | 'minStarCategory'
  | 'minGuestScore'
  | 'amenities'
>;

export const DEFAULT_GUESTS = {
  adults: 2,
  children: 0,
  rooms: 1,
} as const;

export const DEFAULT_HOTEL_SEARCH_CRITERIA: HotelSearchCriteria = {
  destination: '',
  propertyType: 'HOTEL',
  checkIn: '',
  checkOut: '',
  adults: DEFAULT_GUESTS.adults,
  children: DEFAULT_GUESTS.children,
  rooms: DEFAULT_GUESTS.rooms,
};

export const DEFAULT_HOTEL_CATALOG_FILTERS: HotelCatalogFiltersValue = {
  destination: '',
  checkIn: '',
  checkOut: '',
  adults: DEFAULT_GUESTS.adults,
  children: DEFAULT_GUESTS.children,
  rooms: DEFAULT_GUESTS.rooms,
  sort: 'name_asc',
  accommodationTypes: [],
  minPrice: null,
  maxPrice: null,
  minStarCategory: null,
  minGuestScore: null,
  amenities: [],
  minRating: null,
  maxRating: null,
};

export const HOTEL_CATALOG_SORT_OPTIONS: ReadonlyArray<{
  value: HotelCatalogSort;
  label: string;
}> = [
  { value: 'name_asc', label: 'Nombre (A–Z)' },
  { value: 'name_desc', label: 'Nombre (Z–A)' },
  { value: 'city_asc', label: 'Ciudad (A–Z)' },
  { value: 'city_desc', label: 'Ciudad (Z–A)' },
  { value: 'rating_desc', label: 'Mejor calificación' },
  { value: 'rating_asc', label: 'Menor calificación' },
  { value: 'recent', label: 'Más recientes' },
];

const SORT_CONFIG: Record<
  HotelCatalogSort,
  { sortBy: HotelSortField; sortOrder: HotelSortOrder }
> = {
  name_asc: { sortBy: 'name', sortOrder: 'asc' },
  name_desc: { sortBy: 'name', sortOrder: 'desc' },
  city_asc: { sortBy: 'city', sortOrder: 'asc' },
  city_desc: { sortBy: 'city', sortOrder: 'desc' },
  rating_desc: { sortBy: 'rating', sortOrder: 'desc' },
  rating_asc: { sortBy: 'rating', sortOrder: 'asc' },
  recent: { sortBy: 'createdAt', sortOrder: 'desc' },
};

const MAX_OCCUPANCY = 50;
const MAX_PRICE = 9_999_999_999.99;

export function isHotelCatalogSort(
  value: string | null | undefined,
): value is HotelCatalogSort {
  return (
    value === 'name_asc' ||
    value === 'name_desc' ||
    value === 'city_asc' ||
    value === 'city_desc' ||
    value === 'rating_desc' ||
    value === 'rating_asc' ||
    value === 'recent'
  );
}

/** Convierte un valor de query/select a límite de calificación válido (1–5). */
export function parseHotelRatingFilterValue(
  value: string | null | undefined,
): number | null {
  if (value === null || value === undefined || value.trim() === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= 5 ? parsed : null;
}

function parseOptionalNumber(
  value: string | null,
  min: number,
  max: number,
  integer = false,
): number | null {
  if (value === null || value.trim() === '') {
    return null;
  }
  const parsed = Number(value);
  if (
    !Number.isFinite(parsed) ||
    parsed < min ||
    parsed > max ||
    (integer && !Number.isInteger(parsed))
  ) {
    return null;
  }
  return parsed;
}

function readListParam(
  params: { get(name: string): string | null; getAll?(name: string): string[] },
  name: string,
): string[] {
  const all = params.getAll?.(name) ?? [];
  const values = all.length > 0 ? all : [params.get(name)].filter((v): v is string => v !== null);
  return values
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

/** Convierte los filtros de la UI pública al contrato de `GET /hotels`. */
export function toHotelFilter(
  filters: HotelCatalogFiltersValue,
  page: number,
  limit: number,
): HotelFilter {
  const sort = SORT_CONFIG[filters.sort];
  const hasDateRange = Boolean(filters.checkIn && filters.checkOut);

  return {
    destination: filters.destination.trim() || undefined,
    ...(filters.accommodationTypes.length > 0
      ? { accommodationTypes: filters.accommodationTypes }
      : {}),
    ...(hasDateRange
      ? {
          checkIn: filters.checkIn,
          checkOut: filters.checkOut,
          adults: filters.adults,
          children: filters.children,
          rooms: filters.rooms,
        }
      : {}),
    ...(filters.minPrice !== null ? { minPrice: filters.minPrice } : {}),
    ...(filters.maxPrice !== null ? { maxPrice: filters.maxPrice } : {}),
    ...(filters.minStarCategory !== null
      ? { minStarCategory: filters.minStarCategory }
      : {}),
    ...(filters.minGuestScore !== null ? { minGuestScore: filters.minGuestScore } : {}),
    ...(filters.amenities.length > 0 ? { amenities: filters.amenities } : {}),
    ...(filters.minRating !== null ? { minRating: filters.minRating } : {}),
    ...(filters.maxRating !== null ? { maxRating: filters.maxRating } : {}),
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
    status: 'ACTIVE',
    page,
    limit,
  };
}

/** Query params públicos para navegar de la portada al catálogo. */
export function toHotelSearchQueryParams(
  criteria: HotelSearchCriteria,
): Record<string, string> {
  const params: Record<string, string> = {
    propertyType: criteria.propertyType,
    adults: String(criteria.adults),
    children: String(criteria.children),
    rooms: String(criteria.rooms),
  };
  const destination = criteria.destination.trim();
  if (destination) {
    params['destination'] = destination;
  }
  if (criteria.checkIn && criteria.checkOut) {
    params['checkIn'] = criteria.checkIn;
    params['checkOut'] = criteria.checkOut;
  }
  return params;
}

/** Query params del catálogo: búsqueda, filtros laterales y orden. */
export function toHotelCatalogQueryParams(
  filters: HotelCatalogFiltersValue,
): Record<string, string> {
  const params: Record<string, string> = {};
  const destination = filters.destination.trim();
  if (destination) {
    params['destination'] = destination;
  }
  if (filters.accommodationTypes.length > 0) {
    params['accommodationTypes'] = filters.accommodationTypes.join(',');
  }
  if (filters.checkIn && filters.checkOut) {
    params['checkIn'] = filters.checkIn;
    params['checkOut'] = filters.checkOut;
    params['adults'] = String(filters.adults);
    params['children'] = String(filters.children);
    params['rooms'] = String(filters.rooms);
  }
  if (filters.minPrice !== null) {
    params['minPrice'] = String(filters.minPrice);
  }
  if (filters.maxPrice !== null) {
    params['maxPrice'] = String(filters.maxPrice);
  }
  if (filters.minStarCategory !== null) {
    params['minStarCategory'] = String(filters.minStarCategory);
  }
  if (filters.minGuestScore !== null) {
    params['minGuestScore'] = String(filters.minGuestScore);
  }
  if (filters.amenities.length > 0) {
    params['amenities'] = filters.amenities.join(',');
  }
  if (filters.minRating !== null) {
    params['minRating'] = String(filters.minRating);
  }
  if (filters.maxRating !== null) {
    params['maxRating'] = String(filters.maxRating);
  }
  if (filters.sort !== 'name_asc') {
    params['sort'] = filters.sort;
  }
  return params;
}

/** Query params para abrir la ficha con la consulta de disponibilidad prellenada. */
export function toHotelDetailQueryParams(
  criteria: Pick<HotelSearchCriteria, 'checkIn' | 'checkOut' | 'adults' | 'children' | 'rooms'>,
): Record<string, string> | null {
  if (!criteria.checkIn || !criteria.checkOut) {
    return null;
  }
  return {
    checkIn: criteria.checkIn,
    checkOut: criteria.checkOut,
    guests: String(criteria.adults + criteria.children),
    rooms: String(criteria.rooms),
  };
}

function parseDateParam(value: string | null): string {
  const parsed = parseApiDate(value);
  return parsed ? toApiDate(parsed) : '';
}

function parseOccupancy(
  value: string | null,
  fallback: number,
  min: number,
): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= MAX_OCCUPANCY
    ? parsed
    : fallback;
}

/** Interpreta los query params del catálogo con valores seguros por defecto. */
export function parseHotelCatalogFilters(params: {
  get(name: string): string | null;
  getAll?(name: string): string[];
}): HotelCatalogFiltersValue {
  const checkIn = parseDateParam(params.get('checkIn'));
  const checkOut = parseDateParam(params.get('checkOut'));
  const hasBothDates = Boolean(checkIn && checkOut);
  const sortParam = params.get('sort');

  const accommodationTypes: HotelAccommodationType[] = [];
  for (const candidate of readListParam(params, 'accommodationTypes').map((value) =>
    value.toUpperCase(),
  )) {
    // El orden de la URL se conserva para no alterar enlaces existentes.
    if (isHotelAccommodationType(candidate) && !accommodationTypes.includes(candidate)) {
      accommodationTypes.push(candidate);
    }
  }
  const legacyType = params.get('propertyType');
  if (
    isHotelAccommodationType(legacyType) &&
    !accommodationTypes.includes(legacyType)
  ) {
    accommodationTypes.push(legacyType);
  }

  const amenities: string[] = [];
  for (const candidate of readListParam(params, 'amenities').map((value) =>
    value.toUpperCase(),
  )) {
    if (isPublicAmenityFilterCode(candidate) && !amenities.includes(candidate)) {
      amenities.push(candidate);
    }
  }

  let minPrice = parseOptionalNumber(params.get('minPrice'), 0, MAX_PRICE);
  let maxPrice = parseOptionalNumber(params.get('maxPrice'), 0, MAX_PRICE);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    minPrice = null;
    maxPrice = null;
  }

  let minRating = parseHotelRatingFilterValue(params.get('minRating'));
  let maxRating = parseHotelRatingFilterValue(params.get('maxRating'));
  if (minRating !== null && maxRating !== null && minRating > maxRating) {
    minRating = null;
    maxRating = null;
  }

  return {
    destination: params.get('destination')?.trim() ?? '',
    checkIn: hasBothDates ? checkIn : '',
    checkOut: hasBothDates ? checkOut : '',
    adults: parseOccupancy(params.get('adults'), DEFAULT_GUESTS.adults, 1),
    children: parseOccupancy(params.get('children'), DEFAULT_GUESTS.children, 0),
    rooms: parseOccupancy(params.get('rooms'), DEFAULT_GUESTS.rooms, 1),
    sort: isHotelCatalogSort(sortParam) ? sortParam : 'name_asc',
    accommodationTypes,
    minPrice,
    maxPrice,
    minStarCategory: parseOptionalNumber(params.get('minStarCategory'), 1, 5, true),
    minGuestScore: parseOptionalNumber(params.get('minGuestScore'), 0, 10),
    amenities,
    minRating,
    maxRating,
  };
}

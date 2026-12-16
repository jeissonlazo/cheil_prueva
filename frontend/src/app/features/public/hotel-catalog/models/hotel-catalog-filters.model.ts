import type { HotelFilter, HotelSortField, HotelSortOrder } from '../../../hotels/models/hotel-filter.model';
import {
  isHotelPropertyType,
  type HotelPropertyType,
} from '../../../hotels/models/hotel.model';
import { parseApiDate, toApiDate } from '../../../../shared/utils/date.util';

export type HotelCatalogSort =
  | 'name_asc'
  | 'name_desc'
  | 'city_asc'
  | 'city_desc'
  | 'rating_desc'
  | 'rating_asc'
  | 'recent';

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

export interface HotelCatalogFiltersValue extends HotelSearchCriteria {
  sort: HotelCatalogSort;
  minRating: number | null;
  maxRating: number | null;
}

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
  ...DEFAULT_HOTEL_SEARCH_CRITERIA,
  sort: 'name_asc',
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

const RATING_FILTER_VALUES = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export const HOTEL_RATING_FILTER_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'Cualquiera' },
  ...RATING_FILTER_VALUES.map((value) => ({
    value: String(value),
    label: value.toFixed(1),
  })),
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
    propertyType: filters.propertyType,
    ...(hasDateRange
      ? {
          checkIn: filters.checkIn,
          checkOut: filters.checkOut,
          adults: filters.adults,
          children: filters.children,
          rooms: filters.rooms,
        }
      : {}),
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

/** Query params del catálogo, incluyendo orden y rango de calificación. */
export function toHotelCatalogQueryParams(
  filters: HotelCatalogFiltersValue,
): Record<string, string> {
  const params = toHotelSearchQueryParams(filters);
  if (filters.sort !== 'name_asc') {
    params['sort'] = filters.sort;
  }
  if (filters.minRating !== null) {
    params['minRating'] = String(filters.minRating);
  }
  if (filters.maxRating !== null) {
    params['maxRating'] = String(filters.maxRating);
  }
  return params;
}

/** Query params para abrir la ficha con la consulta de disponibilidad prellenada. */
export function toHotelDetailQueryParams(
  criteria: HotelSearchCriteria,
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
}): {
  criteria: HotelSearchCriteria;
  sort: HotelCatalogSort;
  minRating: number | null;
  maxRating: number | null;
} {
  const checkIn = parseDateParam(params.get('checkIn'));
  const checkOut = parseDateParam(params.get('checkOut'));
  const hasBothDates = Boolean(checkIn && checkOut);
  const propertyTypeParam = params.get('propertyType');
  const sortParam = params.get('sort');

  let minRating = parseHotelRatingFilterValue(params.get('minRating'));
  let maxRating = parseHotelRatingFilterValue(params.get('maxRating'));
  if (minRating !== null && maxRating !== null && minRating > maxRating) {
    minRating = null;
    maxRating = null;
  }

  return {
    criteria: {
      destination: params.get('destination')?.trim() ?? '',
      propertyType: isHotelPropertyType(propertyTypeParam) ? propertyTypeParam : 'HOTEL',
      checkIn: hasBothDates ? checkIn : '',
      checkOut: hasBothDates ? checkOut : '',
      adults: parseOccupancy(
        params.get('adults'),
        DEFAULT_GUESTS.adults,
        1,
      ),
      children: parseOccupancy(
        params.get('children'),
        DEFAULT_GUESTS.children,
        0,
      ),
      rooms: parseOccupancy(params.get('rooms'), DEFAULT_GUESTS.rooms, 1),
    },
    sort: isHotelCatalogSort(sortParam) ? sortParam : 'name_asc',
    minRating,
    maxRating,
  };
}

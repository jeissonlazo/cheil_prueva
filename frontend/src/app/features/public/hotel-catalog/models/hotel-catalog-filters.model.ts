import type {
  HotelFilter,
  HotelSortField,
  HotelSortOrder,
} from '../../../hotels/models/hotel-filter.model';

export type HotelCatalogSort =
  | 'name_asc'
  | 'name_desc'
  | 'city_asc'
  | 'city_desc'
  | 'recent';

export interface HotelCatalogFiltersValue {
  search: string;
  city: string;
  sort: HotelCatalogSort;
}

export const DEFAULT_HOTEL_CATALOG_FILTERS: HotelCatalogFiltersValue = {
  search: '',
  city: '',
  sort: 'name_asc',
};

export const HOTEL_CATALOG_SORT_OPTIONS: ReadonlyArray<{
  value: HotelCatalogSort;
  label: string;
}> = [
  { value: 'name_asc', label: 'Nombre (A–Z)' },
  { value: 'name_desc', label: 'Nombre (Z–A)' },
  { value: 'city_asc', label: 'Ciudad (A–Z)' },
  { value: 'city_desc', label: 'Ciudad (Z–A)' },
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
  recent: { sortBy: 'createdAt', sortOrder: 'desc' },
};

export function isHotelCatalogSort(
  value: string | null | undefined,
): value is HotelCatalogSort {
  return (
    value === 'name_asc' ||
    value === 'name_desc' ||
    value === 'city_asc' ||
    value === 'city_desc' ||
    value === 'recent'
  );
}

/** Convierte los filtros de la UI pública al contrato de `GET /hotels`. */
export function toHotelFilter(
  filters: HotelCatalogFiltersValue,
  page: number,
  limit: number,
): HotelFilter {
  const sort = SORT_CONFIG[filters.sort];

  return {
    search: filters.search.trim() || undefined,
    city: filters.city.trim() || undefined,
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
    status: 'ACTIVE',
    page,
    limit,
  };
}

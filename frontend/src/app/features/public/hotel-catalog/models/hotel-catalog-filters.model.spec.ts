import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HOTEL_CATALOG_FILTERS,
  parseHotelCatalogFilters,
  toHotelCatalogQueryParams,
  toHotelDetailQueryParams,
  toHotelFilter,
  toHotelSearchQueryParams,
} from './hotel-catalog-filters.model';

function paramMap(values: Record<string, string | string[]>) {
  const toArray = (name: string): string[] => {
    const value = values[name];
    if (value === undefined) {
      return [];
    }
    return Array.isArray(value) ? value : [value];
  };
  return {
    get: (name: string) => toArray(name)[0] ?? null,
    getAll: (name: string) => toArray(name),
  };
}

describe('modelo de filtros del catálogo', () => {
  it('usa valores por defecto seguros y sin tipo preseleccionado', () => {
    const parsed = parseHotelCatalogFilters(paramMap({}));

    expect(parsed).toEqual({
      destination: '',
      checkIn: '',
      checkOut: '',
      adults: 2,
      children: 0,
      rooms: 1,
      sort: 'name_asc',
      accommodationTypes: [],
      minPrice: null,
      maxPrice: null,
      minStarCategory: null,
      minGuestScore: null,
      amenities: [],
      minRating: null,
      maxRating: null,
    });
    expect(DEFAULT_HOTEL_CATALOG_FILTERS.accommodationTypes).toEqual([]);
  });

  it('interpreta búsqueda, filtros avanzados, legados y orden válidos', () => {
    const parsed = parseHotelCatalogFilters(
      paramMap({
        destination: '  Cartagena  ',
        accommodationTypes: 'HOTEL,RESORT',
        propertyType: 'APARTMENT',
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: '3',
        children: '2',
        rooms: '2',
        sort: 'recent',
        minPrice: '100000',
        maxPrice: '500000',
        minStarCategory: '4',
        minGuestScore: '8.5',
        amenities: 'WIFI,POOL',
        minRating: '4',
        maxRating: '5',
      }),
    );

    expect(parsed).toMatchObject({
      destination: 'Cartagena',
      accommodationTypes: ['HOTEL', 'RESORT', 'APARTMENT'],
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 3,
      children: 2,
      rooms: 2,
      sort: 'recent',
      minPrice: 100000,
      maxPrice: 500000,
      minStarCategory: 4,
      minGuestScore: 8.5,
      amenities: ['WIFI', 'POOL'],
      minRating: 4,
      maxRating: 5,
    });
  });

  it('acepta parámetros repetidos y descarta valores inválidos', () => {
    const repeated = parseHotelCatalogFilters(
      paramMap({
        accommodationTypes: ['HOTEL', 'APARTMENT'],
        amenities: ['wifi', 'BREAKFAST'],
      }),
    );
    expect(repeated.accommodationTypes).toEqual(['HOTEL', 'APARTMENT']);
    expect(repeated.amenities).toEqual(['WIFI', 'BREAKFAST']);

    const invalid = parseHotelCatalogFilters(
      paramMap({
        adults: '0',
        children: '100',
        rooms: '2.5',
        propertyType: 'CASA',
        accommodationTypes: 'CASA,INVALID',
        checkIn: '2099-01-10',
        checkOut: '2099-02-30',
        minPrice: '500000',
        maxPrice: '100000',
        minStarCategory: '6',
        minGuestScore: '11',
        amenities: 'WIFI,NOEXISTE',
        minRating: 'abc',
        maxRating: '5',
        sort: 'invalido',
      }),
    );

    expect(invalid).toMatchObject({
      accommodationTypes: [],
      checkIn: '',
      checkOut: '',
      adults: 2,
      children: 0,
      rooms: 1,
      minPrice: null,
      maxPrice: null,
      minStarCategory: null,
      minGuestScore: null,
      amenities: ['WIFI'],
      minRating: null,
      maxRating: 5,
      sort: 'name_asc',
    });
  });

  it('convierte la búsqueda y los filtros al contrato de GET /hotels', () => {
    const full = toHotelFilter(
      {
        ...DEFAULT_HOTEL_CATALOG_FILTERS,
        destination: '  Cartagena ',
        accommodationTypes: ['HOTEL', 'RESORT'],
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: 2,
        children: 1,
        rooms: 2,
        sort: 'recent',
        minPrice: 100000,
        maxPrice: 500000,
        minStarCategory: 4,
        minGuestScore: 8.5,
        amenities: ['WIFI', 'POOL'],
        minRating: 4,
        maxRating: 5,
      },
      2,
      9,
    );

    expect(full).toEqual({
      destination: 'Cartagena',
      accommodationTypes: ['HOTEL', 'RESORT'],
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 2,
      children: 1,
      rooms: 2,
      minPrice: 100000,
      maxPrice: 500000,
      minStarCategory: 4,
      minGuestScore: 8.5,
      amenities: ['WIFI', 'POOL'],
      minRating: 4,
      maxRating: 5,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });

    expect(
      toHotelFilter({ ...DEFAULT_HOTEL_CATALOG_FILTERS, destination: '   ' }, 1, 9),
    ).toEqual({
      destination: undefined,
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
  });

  it('envía los límites de calificación legados y no duplica parámetros de búsqueda', () => {
    const filters = {
      ...DEFAULT_HOTEL_CATALOG_FILTERS,
      destination: 'Cartagena',
      accommodationTypes: ['HOTEL'] as const,
      minRating: 4.5,
      maxRating: 5,
      sort: 'rating_desc' as const,
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
    };

    expect(toHotelFilter({ ...filters, accommodationTypes: [...filters.accommodationTypes] }, 1, 9)).toMatchObject({
      destination: 'Cartagena',
      accommodationTypes: ['HOTEL'],
      minRating: 4.5,
      maxRating: 5,
      sortBy: 'rating',
      sortOrder: 'desc',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 2,
      children: 0,
      rooms: 1,
    });

    expect(
      toHotelCatalogQueryParams({
        ...filters,
        accommodationTypes: [...filters.accommodationTypes],
      }),
    ).toMatchObject({
      destination: 'Cartagena',
      accommodationTypes: 'HOTEL',
      minRating: '4.5',
      maxRating: '5',
      sort: 'rating_desc',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: '2',
      children: '0',
      rooms: '1',
    });
  });

  it('omite ocupación y tipos vacíos en la URL del catálogo', () => {
    expect(toHotelCatalogQueryParams(DEFAULT_HOTEL_CATALOG_FILTERS)).toEqual({});
    expect(
      toHotelCatalogQueryParams({
        ...DEFAULT_HOTEL_CATALOG_FILTERS,
        minStarCategory: 4,
        minGuestScore: 8,
        amenities: ['WIFI', 'POOL'],
        minPrice: 100000,
        maxPrice: 500000,
      }),
    ).toEqual({
      minPrice: '100000',
      maxPrice: '500000',
      minStarCategory: '4',
      minGuestScore: '8',
      amenities: 'WIFI,POOL',
    });
  });

  it('construye los query params de búsqueda y los de la ficha', () => {
    const criteria = {
      destination: '  Cartagena ',
      propertyType: 'APARTMENT' as const,
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 2,
      children: 1,
      rooms: 2,
    };

    expect(toHotelSearchQueryParams(criteria)).toEqual({
      propertyType: 'APARTMENT',
      adults: '2',
      children: '1',
      rooms: '2',
      destination: 'Cartagena',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
    });
    expect(toHotelDetailQueryParams(criteria)).toEqual({
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: '3',
      rooms: '2',
    });
    expect(
      toHotelDetailQueryParams({ ...criteria, checkIn: '', checkOut: '' }),
    ).toBeNull();
  });
});

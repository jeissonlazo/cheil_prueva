import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HOTEL_CATALOG_FILTERS,
  parseHotelCatalogFilters,
  toHotelCatalogQueryParams,
  toHotelDetailQueryParams,
  toHotelFilter,
  toHotelSearchQueryParams,
} from './hotel-catalog-filters.model';

function paramMap(values: Record<string, string>) {
  return {
    get: (name: string) => values[name] ?? null,
  };
}

describe('modelo de filtros del catálogo', () => {
  it('usa valores por defecto seguros cuando la URL no trae filtros', () => {
    const parsed = parseHotelCatalogFilters(paramMap({}));

    expect(parsed.sort).toBe('name_asc');
    expect(parsed.minRating).toBeNull();
    expect(parsed.maxRating).toBeNull();
    expect(parsed.criteria).toEqual({
      destination: '',
      propertyType: 'HOTEL',
      checkIn: '',
      checkOut: '',
      adults: 2,
      children: 0,
      rooms: 1,
    });
  });

  it('interpreta destino, tipo, fechas, ocupación y orden válidos', () => {
    const parsed = parseHotelCatalogFilters(
      paramMap({
        destination: '  Cartagena  ',
        propertyType: 'RESORT',
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: '3',
        children: '2',
        rooms: '2',
        sort: 'recent',
      }),
    );

    expect(parsed.sort).toBe('recent');
    expect(parsed.criteria).toEqual({
      destination: 'Cartagena',
      propertyType: 'RESORT',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 3,
      children: 2,
      rooms: 2,
    });
  });

  it('descarta fechas incompletas o inválidas y valores de ocupación fuera de rango', () => {
    expect(
      parseHotelCatalogFilters(
        paramMap({ checkIn: '2099-01-10', checkOut: '2099-02-30' }),
      ).criteria,
    ).toMatchObject({ checkIn: '', checkOut: '' });

    expect(
      parseHotelCatalogFilters(paramMap({ checkIn: '2099-01-10' })).criteria,
    ).toMatchObject({ checkIn: '', checkOut: '' });

    expect(
      parseHotelCatalogFilters(
        paramMap({ adults: '0', children: '100', rooms: '2.5', propertyType: 'CASA' }),
      ).criteria,
    ).toMatchObject({ adults: 2, children: 0, rooms: 1, propertyType: 'HOTEL' });
  });

  it('interpreta el rango de calificación y el orden por calificación', () => {
    const parsed = parseHotelCatalogFilters(
      paramMap({
        minRating: '4.5',
        maxRating: '5',
        sort: 'rating_desc',
      }),
    );

    expect(parsed.minRating).toBe(4.5);
    expect(parsed.maxRating).toBe(5);
    expect(parsed.sort).toBe('rating_desc');

    expect(
      parseHotelCatalogFilters(paramMap({ minRating: '4', maxRating: '3' })),
    ).toMatchObject({ minRating: null, maxRating: null });
    expect(
      parseHotelCatalogFilters(paramMap({ minRating: '0', maxRating: '6' })),
    ).toMatchObject({ minRating: null, maxRating: null });
    expect(
      parseHotelCatalogFilters(paramMap({ minRating: 'abc', maxRating: '5' })),
    ).toMatchObject({ minRating: null, maxRating: 5 });
  });

  it('convierte la búsqueda al contrato de GET /hotels', () => {
    const full = toHotelFilter(
      {
        ...DEFAULT_HOTEL_CATALOG_FILTERS,
        destination: '  Cartagena ',
        propertyType: 'RESORT',
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: 2,
        children: 1,
        rooms: 2,
        sort: 'recent',
      },
      2,
      9,
    );

    expect(full).toEqual({
      destination: 'Cartagena',
      propertyType: 'RESORT',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 2,
      children: 1,
      rooms: 2,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });

    const withoutDates = toHotelFilter(
      {
        ...DEFAULT_HOTEL_CATALOG_FILTERS,
        destination: '   ',
      },
      1,
      9,
    );
    expect(withoutDates).toEqual({
      destination: undefined,
      propertyType: 'HOTEL',
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
  });

  it('envía los límites de calificación y el orden por rating a la API', () => {
    const filters = {
      ...DEFAULT_HOTEL_CATALOG_FILTERS,
      destination: 'Cartagena',
      minRating: 4.5,
      maxRating: 5,
      sort: 'rating_desc' as const,
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
    };

    expect(toHotelFilter(filters, 1, 9)).toMatchObject({
      destination: 'Cartagena',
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

    expect(toHotelCatalogQueryParams(filters)).toMatchObject({
      destination: 'Cartagena',
      minRating: '4.5',
      maxRating: '5',
      sort: 'rating_desc',
      propertyType: 'HOTEL',
      adults: '2',
      children: '0',
      rooms: '1',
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

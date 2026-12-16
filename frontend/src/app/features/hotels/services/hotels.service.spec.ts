import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import type { Hotel } from '../models/hotel.model';
import type { PaginatedHotelsResponse } from '../models/hotel-response.model';
import { HotelsService } from './hotels.service';

const hotel: Hotel = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Hotel Central',
  description: 'Hotel céntrico',
  address: 'Calle 10 # 20-30',
  city: 'Bogotá',
  country: 'Colombia',
  accommodationType: 'HOTEL',
  starCategory: 4,
  amenities: [],
  amenityCodes: [],
  status: 'ACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: null,
  priceFrom: null,
  currency: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const paginated: PaginatedHotelsResponse = {
  items: [hotel],
  pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
};

describe('HotelsService', () => {
  let service: HotelsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HotelsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('lista con búsqueda, estado y paginación como query params', () => {
    let received: PaginatedHotelsResponse | undefined;

    service
      .list({ search: '  central ', status: 'INACTIVE', page: 2, limit: 20 })
      .subscribe((result) => {
        received = result;
      });

    const request = httpMock.expectOne(
      (req) => req.url === `${environment.apiUrl}/hotels`,
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('central');
    expect(request.request.params.get('status')).toBe('INACTIVE');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('20');
    request.flush(paginated);

    expect(received).toEqual(paginated);
  });

  it('omite los parámetros de filtro vacíos', () => {
    service.list({ search: '   ', page: 1 }).subscribe();

    const request = httpMock.expectOne((req) => req.url === `${environment.apiUrl}/hotels`);
    expect(request.request.params.keys()).toEqual(['page']);
    request.flush(paginated);
  });

  it('envía destino, tipo, fechas y ocupación al listado', () => {
    service
      .list({
        destination: '  Cartagena ',
        propertyType: 'RESORT',
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: 2,
        children: 1,
        rooms: 2,
      })
      .subscribe();

    const request = httpMock.expectOne((req) => req.url === `${environment.apiUrl}/hotels`);
    expect(request.request.params.get('destination')).toBe('Cartagena');
    expect(request.request.params.get('propertyType')).toBe('RESORT');
    expect(request.request.params.get('checkIn')).toBe('2099-01-10');
    expect(request.request.params.get('checkOut')).toBe('2099-01-12');
    expect(request.request.params.get('adults')).toBe('2');
    expect(request.request.params.get('children')).toBe('1');
    expect(request.request.params.get('rooms')).toBe('2');
    request.flush(paginated);
  });

  it('envía el rango de calificación al listado', () => {
    service.list({ minRating: 4.5, maxRating: 5, sortBy: 'rating', sortOrder: 'desc' }).subscribe();

    const request = httpMock.expectOne((req) => req.url === `${environment.apiUrl}/hotels`);
    expect(request.request.params.get('minRating')).toBe('4.5');
    expect(request.request.params.get('maxRating')).toBe('5');
    expect(request.request.params.get('sortBy')).toBe('rating');
    expect(request.request.params.get('sortOrder')).toBe('desc');
    request.flush(paginated);
  });

  it('envía tipos múltiples, precio, categoría, puntuación y servicios', () => {
    service
      .list({
        accommodationTypes: ['HOTEL', 'RESORT'],
        minPrice: 100000,
        maxPrice: 500000,
        minStarCategory: 4,
        minGuestScore: 8.5,
        amenities: ['WIFI', 'POOL'],
      })
      .subscribe();

    const request = httpMock.expectOne((req) => req.url === `${environment.apiUrl}/hotels`);
    expect(request.request.params.getAll('accommodationTypes')).toEqual(['HOTEL', 'RESORT']);
    expect(request.request.params.get('minPrice')).toBe('100000');
    expect(request.request.params.get('maxPrice')).toBe('500000');
    expect(request.request.params.get('minStarCategory')).toBe('4');
    expect(request.request.params.get('minGuestScore')).toBe('8.5');
    expect(request.request.params.getAll('amenities')).toEqual(['WIFI', 'POOL']);
    request.flush(paginated);
  });

  it('obtiene las opciones del panel y el catálogo completo de servicios', () => {
    service.getFilterOptions().subscribe();
    const optionsRequest = httpMock.expectOne(
      `${environment.apiUrl}/hotels/filter-options`,
    );
    expect(optionsRequest.request.method).toBe('GET');
    optionsRequest.flush({
      priceRange: { minPrice: 100000, maxPrice: 500000 },
      amenities: [],
      accommodationTypes: ['HOTEL'],
      starCategories: [5, 4, 3],
      guestScoreThresholds: [7, 8, 9],
    });

    service.getAmenityCatalog().subscribe();
    const catalogRequest = httpMock.expectOne(
      `${environment.apiUrl}/hotels/amenity-catalog`,
    );
    expect(catalogRequest.request.method).toBe('GET');
    catalogRequest.flush([{ code: 'WIFI', name: 'Wi-Fi', isFilterable: true }]);
  });

  it('envía ciudad y ordenamiento al listado', () => {
    service
      .list({ city: '  Bogotá ', sortBy: 'city', sortOrder: 'desc' })
      .subscribe();

    const request = httpMock.expectOne((req) => req.url === `${environment.apiUrl}/hotels`);
    expect(request.request.params.get('city')).toBe('Bogotá');
    expect(request.request.params.get('sortBy')).toBe('city');
    expect(request.request.params.get('sortOrder')).toBe('desc');
    request.flush(paginated);
  });

  it('lista las ciudades activas', () => {
    let received: string[] | undefined;

    service.listCities().subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/cities`);
    expect(request.request.method).toBe('GET');
    request.flush(['Bogotá', 'Cali']);

    expect(received).toEqual(['Bogotá', 'Cali']);
  });

  it('obtiene un hotel por id', () => {
    let received: Hotel | undefined;

    service.getById(hotel.id).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/${hotel.id}`);
    expect(request.request.method).toBe('GET');
    request.flush(hotel);

    expect(received).toEqual(hotel);
  });

  it('crea un hotel', () => {
    const payload = {
      name: 'Hotel Nuevo',
      description: null,
      address: 'Calle 1',
      city: 'Cali',
      country: 'Colombia',
      status: 'ACTIVE' as const,
    };
    let received: Hotel | undefined;

    service.create(payload).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush(hotel);

    expect(received).toEqual(hotel);
  });

  it('actualiza un hotel con PATCH', () => {
    const payload = { name: 'Hotel Editado', city: 'Medellín' };

    service.update(hotel.id, payload).subscribe();

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/${hotel.id}`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual(payload);
    request.flush({ ...hotel, ...payload });
  });

  it('cambia el estado con el endpoint dedicado', () => {
    service.updateStatus(hotel.id, 'INACTIVE').subscribe();

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/${hotel.id}/status`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'INACTIVE' });
    request.flush({ ...hotel, status: 'INACTIVE' });
  });

  it('elimina un hotel', () => {
    let completed = false;

    service.delete(hotel.id).subscribe({
      complete: () => {
        completed = true;
      },
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/${hotel.id}`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });
});

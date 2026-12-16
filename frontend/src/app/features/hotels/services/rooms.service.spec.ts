import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import type { RoomType } from '../models/room-type.model';
import type { RoomUnit } from '../models/room-unit.model';
import { RoomsService } from './rooms.service';

const hotelId = '11111111-1111-4111-8111-111111111111';

const roomType: RoomType = {
  id: '22222222-2222-4222-8222-222222222222',
  hotelId,
  name: 'Estándar',
  description: 'Habitación cómoda',
  capacity: 2,
  bedConfiguration: '1 cama doble',
  basePrice: 180000,
  currency: 'COP',
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const roomUnit: RoomUnit = {
  id: '33333333-3333-4333-8333-333333333333',
  hotelId,
  roomTypeId: roomType.id,
  roomTypeName: 'Estándar',
  roomNumber: '101',
  floor: 1,
  status: 'AVAILABLE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('RoomsService', () => {
  let service: RoomsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RoomsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('lista los tipos de habitación del hotel', () => {
    let received: RoomType[] | undefined;

    service.listRoomTypes(hotelId).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/${hotelId}/room-types`);
    expect(request.request.method).toBe('GET');
    request.flush([roomType]);

    expect(received).toEqual([roomType]);
  });

  it('crea y actualiza tipos de habitación', () => {
    const createPayload = {
      name: 'Suite',
      capacity: 4,
      basePrice: 450000,
      status: 'ACTIVE' as const,
    };

    service.createRoomType(hotelId, createPayload).subscribe();

    const createRequest = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/room-types`,
    );
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(createPayload);
    createRequest.flush(roomType);

    service.updateRoomType(hotelId, roomType.id, { basePrice: 500000 }).subscribe();

    const updateRequest = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/room-types/${roomType.id}`,
    );
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({ basePrice: 500000 });
    updateRequest.flush(roomType);
  });

  it('elimina un tipo de habitación', () => {
    let completed = false;

    service.deleteRoomType(hotelId, roomType.id).subscribe({
      complete: () => {
        completed = true;
      },
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/room-types/${roomType.id}`,
    );
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('lista unidades aplicando los filtros como parámetros', () => {
    service
      .listRoomUnits(hotelId, { search: ' 10 ', status: 'MAINTENANCE', roomTypeId: roomType.id })
      .subscribe();

    const request = httpMock.expectOne(
      (candidate) =>
        candidate.url === `${environment.apiUrl}/hotels/${hotelId}/room-units`,
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('10');
    expect(request.request.params.get('status')).toBe('MAINTENANCE');
    expect(request.request.params.get('roomTypeId')).toBe(roomType.id);
    request.flush([roomUnit]);
  });

  it('crea, actualiza y elimina unidades físicas', () => {
    const createPayload = {
      roomTypeId: roomType.id,
      roomNumber: '101',
      floor: 1,
      status: 'AVAILABLE' as const,
    };

    service.createRoomUnit(hotelId, createPayload).subscribe();

    const createRequest = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/room-units`,
    );
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(createPayload);
    createRequest.flush(roomUnit);

    service.updateRoomUnit(hotelId, roomUnit.id, { status: 'MAINTENANCE' }).subscribe();

    const updateRequest = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/room-units/${roomUnit.id}`,
    );
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({ status: 'MAINTENANCE' });
    updateRequest.flush({ ...roomUnit, status: 'MAINTENANCE' });

    service.deleteRoomUnit(hotelId, roomUnit.id).subscribe();

    const deleteRequest = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/room-units/${roomUnit.id}`,
    );
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('consulta la disponibilidad por fechas, huéspedes y habitaciones', () => {
    let received: unknown;

    service
      .getAvailability(hotelId, {
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        guests: 2,
        rooms: 2,
      })
      .subscribe((result) => {
        received = result;
      });

    const request = httpMock.expectOne(
      (candidate) =>
        candidate.url === `${environment.apiUrl}/hotels/${hotelId}/availability`,
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('checkIn')).toBe('2099-01-10');
    expect(request.request.params.get('checkOut')).toBe('2099-01-12');
    expect(request.request.params.get('guests')).toBe('2');
    expect(request.request.params.get('rooms')).toBe('2');

    const body = {
      hotelId,
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 2,
      rooms: 2,
      roomTypes: [],
    };
    request.flush(body);

    expect(received).toEqual(body);
  });
});

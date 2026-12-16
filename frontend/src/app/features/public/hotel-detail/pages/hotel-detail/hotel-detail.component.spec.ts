import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotelPhoto } from '../../../../hotels/models/hotel-photo.model';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import type { RoomType } from '../../../../hotels/models/room-type.model';
import { HotelPhotosService } from '../../../../hotels/services/hotel-photos.service';
import { HotelReviewsService } from '../../../../hotels/services/hotel-reviews.service';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import { RoomsService } from '../../../../hotels/services/rooms.service';
import { HotelDetailComponent } from './hotel-detail.component';

const hotel: Hotel = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Hotel Central',
  description: 'Descripción del hotel',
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

const photos: HotelPhoto[] = [
  {
    id: 'photo-1',
    url: 'https://res.cloudinary.com/demo/image/upload/piscina.jpg',
    altText: 'Piscina',
    isPrimary: true,
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const roomTypes: RoomType[] = [
  {
    id: 'type-1',
    hotelId: hotel.id,
    name: 'Estándar',
    description: 'Habitación estándar',
    capacity: 2,
    bedConfiguration: '1 cama doble',
    basePrice: 180000,
    currency: 'COP',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'type-2',
    hotelId: hotel.id,
    name: 'Suite Inactiva',
    description: 'No debe mostrarse',
    capacity: 4,
    bedConfiguration: '2 camas',
    basePrice: 400000,
    currency: 'COP',
    status: 'INACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('HotelDetailComponent', () => {
  let hotelsService: { getById: ReturnType<typeof vi.fn> };
  let hotelPhotosService: { list: ReturnType<typeof vi.fn> };
  let roomsService: {
    listRoomTypes: ReturnType<typeof vi.fn>;
    getAvailability: ReturnType<typeof vi.fn>;
  };
  let reviewsService: {
    list: ReturnType<typeof vi.fn>;
    getMine: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    deleteMine: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    sessionStorage.clear();
    hotelsService = { getById: vi.fn().mockReturnValue(of(hotel)) };
    hotelPhotosService = { list: vi.fn().mockReturnValue(of(photos)) };
    roomsService = {
      listRoomTypes: vi.fn().mockReturnValue(of(roomTypes)),
      getAvailability: vi.fn().mockReturnValue(
        of({
          hotelId: hotel.id,
          checkIn: '2099-01-10',
          checkOut: '2099-01-12',
          guests: 4,
          rooms: 2,
          roomTypes: [],
        }),
      ),
    };
    reviewsService = {
      list: vi.fn().mockReturnValue(
        of({
          items: [],
          pagination: { page: 1, limit: 5, totalItems: 0, totalPages: 0 },
        }),
      ),
      getMine: vi.fn().mockReturnValue(of(null)),
      upsert: vi.fn(),
      deleteMine: vi.fn(),
    };

    await TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'hotels/:id', component: HotelDetailComponent }]),
        { provide: HotelsService, useValue: hotelsService },
        { provide: HotelPhotosService, useValue: hotelPhotosService },
        { provide: RoomsService, useValue: roomsService },
        { provide: HotelReviewsService, useValue: reviewsService },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  async function navigate() {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/hotels/${hotel.id}`, HotelDetailComponent);
    harness.detectChanges();
    return harness;
  }

  it('carga el hotel, las fotos y solo los tipos de habitación activos', async () => {
    const harness = await navigate();
    const text = harness.routeNativeElement?.textContent ?? '';

    expect(hotelsService.getById).toHaveBeenCalledWith(hotel.id);
    expect(hotelPhotosService.list).toHaveBeenCalledWith(hotel.id);
    expect(roomsService.listRoomTypes).toHaveBeenCalledWith(hotel.id);

    expect(text).toContain('Hotel Central');
    expect(text).toContain('Calle 10 # 20-30');
    expect(text).toContain('Descripción del hotel');
    expect(text).toContain('Estándar');
    expect(text).not.toContain('Suite Inactiva');
    expect(text).toContain('Consulta de disponibilidad');
    expect(text).toContain('no constituye una reserva');
    expect(text).toContain('Calificaciones y reseñas');
    expect(reviewsService.list).toHaveBeenCalledWith(hotel.id, {
      page: 1,
      limit: 5,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(text).not.toContain('/ 5');

    expect(
      harness.routeNativeElement
        ?.querySelector('app-hotel-gallery .hotel-gallery__main-image')
        ?.getAttribute('src'),
    ).toBe(photos[0].url);
    expect(TestBed.inject(Title).getTitle()).toBe('Hotel Central · NTS Hoteles');
  });

  it('prellena y consulta la disponibilidad con los parámetros de la búsqueda', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(
      `/hotels/${hotel.id}?checkIn=2099-01-10&checkOut=2099-01-12&guests=4&rooms=2`,
      HotelDetailComponent,
    );
    harness.detectChanges();

    expect(roomsService.getAvailability).toHaveBeenCalledWith(hotel.id, {
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 4,
      rooms: 2,
    });

    const element = harness.routeNativeElement as HTMLElement;
    expect((element.querySelector('#public-availability-guests') as HTMLInputElement).value).toBe(
      '4',
    );
    expect((element.querySelector('#public-availability-rooms') as HTMLInputElement).value).toBe(
      '2',
    );
  });

  it('oculta un hotel inactivo aunque el backend lo devuelva', async () => {
    hotelsService.getById.mockReturnValue(of({ ...hotel, status: 'INACTIVE' }));

    const harness = await navigate();

    expect(harness.routeNativeElement?.textContent).toContain('Hotel no encontrado');
    expect(harness.routeNativeElement?.textContent).not.toContain('Hotel Central');
    expect(TestBed.inject(Title).getTitle()).toBe('Hotel no encontrado · NTS Hoteles');
  });

  it('muestra no encontrado cuando el hotel devuelve 404', async () => {
    hotelsService.getById.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );

    const harness = await navigate();

    expect(harness.routeNativeElement?.textContent).toContain('Hotel no encontrado');
  });

  it('muestra el error y permite reintentar la carga', async () => {
    hotelsService.getById.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    const harness = await navigate();
    expect(harness.routeNativeElement?.textContent).toContain('No se pudo cargar el hotel');

    const retryButton = Array.from(
      harness.routeNativeElement?.querySelectorAll('button') ?? [],
    ).find((button) => button.textContent?.includes('Reintentar'));
    expect(retryButton).toBeDefined();

    retryButton?.click();
    harness.detectChanges();

    expect(harness.routeNativeElement?.textContent).toContain('Hotel Central');
  });
});

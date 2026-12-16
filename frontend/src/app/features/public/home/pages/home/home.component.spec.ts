import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextWeekendRange, toApiDate } from '../../../../../shared/utils/date.util';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import { HomeComponent } from './home.component';

const hotel: Hotel = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Hotel Central',
  description: 'Hotel céntrico',
  address: 'Calle 10 # 20-30',
  city: 'Bogotá',
  country: 'Colombia',
  accommodationType: 'HOTEL',
  starCategory: 4,
  amenities: ['Wi-Fi', 'Desayuno'],
  amenityCodes: ['WIFI', 'BREAKFAST'],
  status: 'ACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: 'https://res.cloudinary.com/demo/image/upload/central.jpg',
  priceFrom: 180000,
  currency: 'COP',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('HomeComponent', () => {
  let hotelsService: {
    list: ReturnType<typeof vi.fn>;
    listCities: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    hotelsService = {
      list: vi.fn().mockReturnValue(
        of({
          items: [hotel],
          pagination: { page: 1, limit: 6, totalItems: 8, totalPages: 2 },
        }),
      ),
      listCities: vi.fn().mockReturnValue(of(['Bogotá', 'Cartagena'])),
    };

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        { provide: HotelsService, useValue: hotelsService },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  async function render() {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('carga hoteles activos y ciudades, y muestra la portada', async () => {
    const fixture = await render();

    expect(hotelsService.list).toHaveBeenCalledWith({
      status: 'ACTIVE',
      sortBy: 'createdAt',
      sortOrder: 'desc',
      page: 1,
      limit: 6,
    });
    expect(hotelsService.listCities).toHaveBeenCalled();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Encuentra tu próximo hotel');
    expect(text).toContain('Hotel Central');
    expect(text).toContain('Sin reseñas');
    expect(text).toContain('2 adultos · 1 habitación');
    expect(text).not.toContain('/ 5');
    expect(
      fixture.nativeElement.querySelector('app-hotel-card img')?.getAttribute('src'),
    ).toBe(hotel.primaryPhotoUrl);

    expect(fixture.nativeElement.querySelector('app-hotel-search-bar')).not.toBeNull();
    expect(
      (fixture.nativeElement.querySelector('#hotel-search-destination') as HTMLInputElement)
        .placeholder,
    ).toBe('Ciudad o nombre del hotel');
    expect(
      fixture.nativeElement.querySelectorAll('#hotel-search-cities option').length,
    ).toBe(2);
  });

  it('navega al catálogo con destino, tipo, fechas y ocupación', async () => {
    const fixture = await render();
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const { checkIn, checkOut } = nextWeekendRange();

    const destinationInput = fixture.nativeElement.querySelector(
      '#hotel-search-destination',
    ) as HTMLInputElement;
    destinationInput.value = '  Cartagena  ';
    destinationInput.dispatchEvent(new Event('input'));

    const tab = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.hotel-search-bar__tab',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Apartamentos'));
    expect(tab).toBeDefined();
    tab?.click();
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector(
      'app-hotel-search-bar form',
    ) as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(['/hotels'], {
      queryParams: {
        propertyType: 'APARTMENT',
        adults: '2',
        children: '0',
        rooms: '1',
        destination: 'Cartagena',
        checkIn: toApiDate(checkIn),
        checkOut: toApiDate(checkOut),
      },
    });
  });

  it('muestra el error y permite reintentar la carga', async () => {
    hotelsService.list.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { message: 'El servidor no respondió.' },
          }),
      ),
    );

    const fixture = await render();
    expect(fixture.nativeElement.textContent).toContain(
      'El servidor no respondió.',
    );

    const retryButton = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Reintentar'));
    expect(retryButton).toBeDefined();

    retryButton?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Hotel Central');
  });

  it('muestra el estado vacío cuando no hay hoteles activos', async () => {
    hotelsService.list.mockReturnValueOnce(
      of({
        items: [],
        pagination: { page: 1, limit: 6, totalItems: 0, totalPages: 0 },
      }),
    );

    const fixture = await render();

    expect(fixture.nativeElement.textContent).toContain('No hay alojamientos activos por ahora');
    expect(fixture.nativeElement.querySelector('app-hotel-card')).toBeNull();
  });
});

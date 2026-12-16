import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import { HotelCatalogComponent } from './hotel-catalog.component';

const hotel: Hotel = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Hotel Central',
  description: 'Hotel céntrico',
  address: 'Calle 10 # 20-30',
  city: 'Bogotá',
  country: 'Colombia',
  propertyType: 'HOTEL',
  amenities: ['Wi-Fi', 'Desayuno'],
  status: 'ACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: null,
  priceFrom: 180000,
  currency: 'COP',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function page(items: Hotel[], overrides: Record<string, number> = {}) {
  return {
    items,
    pagination: {
      page: 1,
      limit: 9,
      totalItems: 18,
      totalPages: 3,
      ...overrides,
    },
  };
}

describe('HotelCatalogComponent', () => {
  let hotelsService: {
    list: ReturnType<typeof vi.fn>;
    listCities: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    hotelsService = {
      list: vi.fn().mockReturnValue(of(page([hotel]))),
      listCities: vi.fn().mockReturnValue(of(['Bogotá', 'Cartagena'])),
    };

    await TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'hotels', component: HotelCatalogComponent }]),
        { provide: HotelsService, useValue: hotelsService },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  async function navigate(url: string) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, HotelCatalogComponent);
    harness.detectChanges();
    return harness;
  }

  it('carga con los criterios de la URL y sincroniza la barra de búsqueda', async () => {
    const harness = await navigate(
      `/hotels?destination=Cartagena&propertyType=RESORT&checkIn=2099-01-10&checkOut=2099-01-12&adults=2&children=1&rooms=2&sort=city_desc&page=2`,
    );

    expect(hotelsService.list).toHaveBeenCalledWith({
      destination: 'Cartagena',
      propertyType: 'RESORT',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 2,
      children: 1,
      rooms: 2,
      sortBy: 'city',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });
    expect(harness.routeNativeElement?.textContent).toContain('Hotel Central');
    expect(harness.routeNativeElement?.textContent).toContain('Página 2 de 3');

    const element = harness.routeNativeElement as HTMLElement;
    expect((element.querySelector('#hotel-search-destination') as HTMLInputElement).value).toBe(
      'Cartagena',
    );
    expect(
      (element.querySelector('#catalog-sort') as HTMLSelectElement).value,
    ).toBe('city_desc');
    expect(element.querySelector('button[aria-pressed="true"]')?.textContent).toContain(
      'Resorts',
    );
    expect(element.textContent).toContain('2 adultos · 1 niño · 2 habitaciones');
  });

  it('carga y sincroniza el rango de calificación y el orden por rating desde la URL', async () => {
    const harness = await navigate(
      '/hotels?minRating=4&maxRating=5&sort=rating_desc',
    );
    const element = harness.routeNativeElement as HTMLElement;

    expect(hotelsService.list).toHaveBeenCalledWith({
      destination: undefined,
      propertyType: 'HOTEL',
      minRating: 4,
      maxRating: 5,
      sortBy: 'rating',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(
      (element.querySelector('#catalog-min-rating') as HTMLSelectElement).value,
    ).toBe('4');
    expect(
      (element.querySelector('#catalog-max-rating') as HTMLSelectElement).value,
    ).toBe('5');
    expect(
      (element.querySelector('#catalog-sort') as HTMLSelectElement).value,
    ).toBe('rating_desc');
  });

  it('actualiza la API y la URL al cambiar los límites de calificación', async () => {
    const harness = await navigate(
      '/hotels?minRating=4&maxRating=5&sort=rating_desc',
    );
    const element = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const maxRating = element.querySelector(
      '#catalog-max-rating',
    ) as HTMLSelectElement;
    maxRating.value = '3';
    maxRating.dispatchEvent(new Event('change'));
    harness.detectChanges();

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      propertyType: 'HOTEL',
      maxRating: 3,
      sortBy: 'rating',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(
      (element.querySelector('#catalog-min-rating') as HTMLSelectElement).value,
    ).toBe('');
    expect(
      (element.querySelector('#catalog-max-rating') as HTMLSelectElement).value,
    ).toBe('3');
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        propertyType: 'HOTEL',
        adults: '2',
        children: '0',
        rooms: '1',
        sort: 'rating_desc',
        maxRating: '3',
      },
    });
  });

  it('cambia el orden a ascendente por calificación', async () => {
    const harness = await navigate('/hotels');
    const element = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const sort = element.querySelector('#catalog-sort') as HTMLSelectElement;
    sort.value = 'rating_asc';
    sort.dispatchEvent(new Event('change'));
    harness.detectChanges();

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      propertyType: 'HOTEL',
      sortBy: 'rating',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        propertyType: 'HOTEL',
        adults: '2',
        children: '0',
        rooms: '1',
        sort: 'rating_asc',
      },
    });
  });

  it('envía una nueva búsqueda y actualiza la URL', async () => {
    const harness = await navigate(
      '/hotels?destination=Cartagena&propertyType=HOTEL&checkIn=2099-01-10&checkOut=2099-01-12&adults=2&children=0&rooms=1',
    );
    const element = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const destination = element.querySelector('#hotel-search-destination') as HTMLInputElement;
    destination.value = '  Bogotá  ';
    destination.dispatchEvent(new Event('input'));

    const apartmentTab = Array.from(
      element.querySelectorAll('.hotel-search-bar__tab') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Apartamentos'));
    apartmentTab?.click();
    harness.detectChanges();

    const form = element.querySelector('app-hotel-search-bar form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    harness.detectChanges();

    expect(navigateSpy).toHaveBeenCalled();
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        propertyType: 'APARTMENT',
        adults: '2',
        children: '0',
        rooms: '1',
        destination: 'Bogotá',
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
      },
    });
    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: 'Bogotá',
      propertyType: 'APARTMENT',
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      adults: 2,
      children: 0,
      rooms: 1,
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
  });

  it('navega entre páginas y actualiza la URL', async () => {
    const harness = await navigate('/hotels');

    expect(hotelsService.list).toHaveBeenCalledWith({
      destination: undefined,
      propertyType: 'HOTEL',
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const nextButton = Array.from(
      harness.routeNativeElement?.querySelectorAll('button') ?? [],
    ).find((button) => button.textContent?.includes('Siguiente'));
    expect(nextButton).toBeTruthy();

    nextButton?.click();
    harness.detectChanges();

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      propertyType: 'HOTEL',
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        propertyType: 'HOTEL',
        adults: '2',
        children: '0',
        rooms: '1',
        page: '2',
      },
    });
  });

  it('cambia el orden y vuelve a la primera página', async () => {
    const harness = await navigate('/hotels?page=2');
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const sortSelect = harness.routeNativeElement?.querySelector(
      '#catalog-sort',
    ) as HTMLSelectElement;
    sortSelect.value = 'recent';
    sortSelect.dispatchEvent(new Event('change'));
    harness.detectChanges();

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      propertyType: 'HOTEL',
      sortBy: 'createdAt',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        propertyType: 'HOTEL',
        adults: '2',
        children: '0',
        rooms: '1',
        sort: 'recent',
      },
    });
  });

  it('muestra el estado vacío con filtros activos', async () => {
    hotelsService.list.mockReturnValueOnce(
      of({
        items: [],
        pagination: { page: 1, limit: 9, totalItems: 0, totalPages: 0 },
      }),
    );

    const harness = await navigate('/hotels?destination=NoExiste');

    expect(harness.routeNativeElement?.textContent).toContain('Sin resultados');
    expect(harness.routeNativeElement?.textContent).toContain(
      'No se encontraron alojamientos con los filtros actuales',
    );
  });

  it('muestra el error y permite reintentar', async () => {
    hotelsService.list.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { message: 'El servidor no respondió.' },
          }),
      ),
    );

    const harness = await navigate('/hotels');

    expect(harness.routeNativeElement?.textContent).toContain('El servidor no respondió.');
    expect(harness.routeNativeElement?.textContent).toContain(
      'No se pudieron cargar los alojamientos',
    );

    const retryButton = Array.from(
      harness.routeNativeElement?.querySelectorAll('button') ?? [],
    ).find((button) => button.textContent?.includes('Reintentar'));
    expect(retryButton).toBeDefined();

    retryButton?.click();
    harness.detectChanges();

    expect(harness.routeNativeElement?.textContent).toContain('Hotel Central');
  });
});

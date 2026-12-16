import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotelFilterOptions } from '../../../../hotels/models/hotel-filter-options.model';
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
  accommodationType: 'HOTEL',
  starCategory: 4,
  amenities: ['Wi-Fi', 'Desayuno'],
  amenityCodes: ['WIFI', 'BREAKFAST'],
  status: 'ACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: null,
  priceFrom: 180000,
  currency: 'COP',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const filterOptions: HotelFilterOptions = {
  priceRange: { minPrice: 100000, maxPrice: 500000 },
  amenities: [
    { code: 'WIFI', name: 'Wi-Fi' },
    { code: 'POOL', name: 'Piscina' },
    { code: 'BREAKFAST', name: 'Desayuno' },
    { code: 'PARKING', name: 'Estacionamiento' },
    { code: 'AIR_CONDITIONING', name: 'Aire acondicionado' },
  ],
  accommodationTypes: ['HOTEL', 'APARTMENT', 'RESORT', 'HOSTEL'],
  starCategories: [5, 4, 3],
  guestScoreThresholds: [7, 8, 9],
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

function checkboxByLabel(root: HTMLElement, text: string): HTMLInputElement {
  const labels = Array.from(root.querySelectorAll('app-hotel-filters label'));
  const label = labels.find((element) => element.textContent?.includes(text));
  const input = label?.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
  if (!input) {
    throw new Error(`No se encontró el checkbox ${text}`);
  }
  return input;
}

function clickButtonByText(root: HTMLElement, text: string): void {
  const button = Array.from(root.querySelectorAll('button')).find((element) =>
    element.textContent?.includes(text),
  );
  if (!button) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  button.click();
}

describe('HotelCatalogComponent', () => {
  let hotelsService: {
    list: ReturnType<typeof vi.fn>;
    listCities: ReturnType<typeof vi.fn>;
    getFilterOptions: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.restoreAllMocks();
    hotelsService = {
      list: vi.fn().mockReturnValue(of(page([hotel]))),
      listCities: vi.fn().mockReturnValue(of(['Bogotá', 'Cartagena'])),
      getFilterOptions: vi.fn().mockReturnValue(of(filterOptions)),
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
    await settle(harness);
    return harness;
  }

  async function settle(harness: RouterTestingHarness) {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('carga la URL con búsqueda, filtros laterales, orden y página', async () => {
    const harness = await navigate(
      '/hotels?destination=Cartagena&propertyType=RESORT&accommodationTypes=HOTEL,RESORT&checkIn=2099-01-10&checkOut=2099-01-12&adults=2&children=1&rooms=2&sort=city_desc&page=2&minPrice=100000&maxPrice=500000&minStarCategory=4&minGuestScore=8.5&amenities=WIFI,POOL&minRating=4&maxRating=5',
    );

    expect(hotelsService.list).toHaveBeenCalledWith({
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
      sortBy: 'city',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });
    expect(hotelsService.getFilterOptions).toHaveBeenCalled();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.textContent).toContain('Hotel Central');
    expect(element.textContent).toContain('Página 2 de 3');
    expect((element.querySelector('#hotel-search-destination') as HTMLInputElement).value).toBe(
      'Cartagena',
    );
    expect((element.querySelector('#catalog-sort') as HTMLSelectElement).value).toBe(
      'city_desc',
    );
    expect(element.querySelector('.hotel-search-bar__tab')).toBeNull();
    expect(element.querySelector('#catalog-min-rating')).toBeNull();
    expect(element.querySelector('#catalog-max-rating')).toBeNull();
    expect(element.querySelector('app-hotel-filters')).not.toBeNull();
    expect(element.querySelector('hlm-dialog')).toBeNull();
    expect(element.textContent).toContain('2 adultos · 1 niño · 2 habitaciones');
    expect(element.textContent).toContain('Wi-Fi gratis');
    expect(element.textContent).toContain('Parqueadero');
    expect(checkboxByLabel(element, 'Hotel').checked).toBe(true);
    expect(checkboxByLabel(element, 'Resort').checked).toBe(true);
    expect(checkboxByLabel(element, 'Piscina').checked).toBe(true);
  });

  it('aplica un servicio del panel, actualiza la API y conserva el tipo y el orden', async () => {
    const harness = await navigate(
      '/hotels?accommodationTypes=HOTEL&sort=rating_desc&page=2',
    );
    const element = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const pool = checkboxByLabel(element, 'Piscina');
    pool.checked = true;
    pool.dispatchEvent(new Event('change'));
    await settle(harness);

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      accommodationTypes: ['HOTEL'],
      amenities: ['POOL'],
      sortBy: 'rating',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        accommodationTypes: 'HOTEL',
        amenities: 'POOL',
        sort: 'rating_desc',
      },
    });
    expect((element.querySelector('#catalog-sort') as HTMLSelectElement).value).toBe(
      'rating_desc',
    );
  });

  it('restablece todos los criterios, conserva el orden y vuelve a la primera página', async () => {
    const harness = await navigate(
      '/hotels?destination=Cartagena&accommodationTypes=HOTEL,RESORT&checkIn=2099-01-10&checkOut=2099-01-12&adults=3&children=1&rooms=2&minPrice=120000&maxPrice=400000&minStarCategory=4&minGuestScore=8&amenities=WIFI,POOL&minRating=4&maxRating=5&sort=rating_desc&page=2',
    );
    const element = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    clickButtonByText(element, 'Restablecer');
    await settle(harness);

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      sortBy: 'rating',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: { sort: 'rating_desc' },
    });
    expect((element.querySelector('#hotel-search-destination') as HTMLInputElement).value).toBe(
      '',
    );
    expect((element.querySelector('#catalog-sort') as HTMLSelectElement).value).toBe(
      'rating_desc',
    );
    expect(checkboxByLabel(element, 'Hotel').checked).toBe(false);
    expect(checkboxByLabel(element, 'Piscina').checked).toBe(false);
  });

  it('mantiene el tipo del panel al enviar una nueva búsqueda desde la barra superior', async () => {
    const harness = await navigate('/hotels?accommodationTypes=RESORT');
    const element = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const destination = element.querySelector('#hotel-search-destination') as HTMLInputElement;
    destination.value = '  Bogotá  ';
    destination.dispatchEvent(new Event('input'));
    const form = element.querySelector('app-hotel-search-bar form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    await settle(harness);

    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        destination: 'Bogotá',
        accommodationTypes: 'RESORT',
      },
    });
    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: 'Bogotá',
      accommodationTypes: ['RESORT'],
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
  });

  it('interpreta los parámetros legados minRating/maxRating en la URL', async () => {
    await navigate('/hotels?minRating=4&maxRating=5&sort=rating_desc');

    expect(hotelsService.list).toHaveBeenCalledWith({
      destination: undefined,
      minRating: 4,
      maxRating: 5,
      sortBy: 'rating',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
  });

  it('cambia el orden y vuelve a la primera página', async () => {
    const harness = await navigate('/hotels?page=2');
    const element = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const sortSelect = element.querySelector('#catalog-sort') as HTMLSelectElement;
    sortSelect.value = 'recent';
    sortSelect.dispatchEvent(new Event('change'));
    await settle(harness);

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: { sort: 'recent' },
    });
  });

  it('navega entre páginas y actualiza la URL', async () => {
    const harness = await navigate('/hotels');

    expect(hotelsService.list).toHaveBeenCalledWith({
      destination: undefined,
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
    await settle(harness);

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      destination: undefined,
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: { page: '2' },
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
    await settle(harness);

    expect(harness.routeNativeElement?.textContent).toContain('Hotel Central');
  });
});

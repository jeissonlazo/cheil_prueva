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
  status: 'ACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: null,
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
      listCities: vi.fn().mockReturnValue(of(['Bogotá', 'Cali'])),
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

  it('carga el catálogo con los filtros de la URL y aplica cambios de filtro', async () => {
    const harness = await navigate(
      `/hotels?search=central&city=${encodeURIComponent('Bogotá')}&sort=city_desc&page=2`,
    );

    expect(hotelsService.list).toHaveBeenCalledWith({
      search: 'central',
      city: 'Bogotá',
      sortBy: 'city',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });
    expect(harness.routeNativeElement?.textContent).toContain('Hotel Central');
    expect(harness.routeNativeElement?.textContent).toContain('Página 2 de 3');

    const citySelect = harness.routeNativeElement?.querySelector(
      '#catalog-city',
    ) as HTMLSelectElement;
    expect(citySelect.value).toBe('Bogotá');

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    citySelect.value = 'Cali';
    citySelect.dispatchEvent(new Event('change'));
    harness.detectChanges();

    expect(hotelsService.list).toHaveBeenLastCalledWith({
      search: 'central',
      city: 'Cali',
      sortBy: 'city',
      sortOrder: 'desc',
      status: 'ACTIVE',
      page: 1,
      limit: 9,
    });
    expect(navigateSpy).toHaveBeenCalled();
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: {
        search: 'central',
        city: 'Cali',
        sort: 'city_desc',
        page: null,
      },
      replaceUrl: true,
    });
  });

  it('navega entre páginas y actualiza la URL', async () => {
    const harness = await navigate('/hotels');

    expect(hotelsService.list).toHaveBeenCalledWith({
      search: undefined,
      city: undefined,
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
      search: undefined,
      city: undefined,
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
      page: 2,
      limit: 9,
    });
    expect(navigateSpy).toHaveBeenCalled();
    expect(navigateSpy.mock.calls.at(-1)?.[1]).toMatchObject({
      queryParams: { page: 2 },
      replaceUrl: true,
    });
  });

  it('muestra el estado vacío con filtros activos', async () => {
    hotelsService.list.mockReturnValueOnce(
      of({
        items: [],
        pagination: { page: 1, limit: 9, totalItems: 0, totalPages: 0 },
      }),
    );

    const harness = await navigate('/hotels?search=nada');

    expect(harness.routeNativeElement?.textContent).toContain('Sin resultados');
    expect(
      harness.routeNativeElement?.textContent,
    ).toContain('No se encontraron hoteles con los filtros actuales');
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

    const retryButton = Array.from(
      harness.routeNativeElement?.querySelectorAll('button') ?? [],
    ).find((button) => button.textContent?.includes('Reintentar'));
    expect(retryButton).toBeDefined();

    retryButton?.click();
    harness.detectChanges();

    expect(harness.routeNativeElement?.textContent).toContain('Hotel Central');
  });
});

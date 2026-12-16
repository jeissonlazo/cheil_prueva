import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@spartan-ng/brain/sonner';
import type { HotelFilter, HotelFiltersValue } from '../../models/hotel-filter.model';
import type { Hotel } from '../../models/hotel.model';
import type { PaginatedHotelsResponse } from '../../models/hotel-response.model';
import { HotelsService } from '../../services/hotels.service';
import { AdminHotelsComponent } from './admin-hotels.component';

vi.mock('@spartan-ng/brain/sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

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

function paginated(
  items: Hotel[] = [hotel],
  overrides: Partial<PaginatedHotelsResponse['pagination']> = {},
): PaginatedHotelsResponse {
  return {
    items,
    pagination: {
      page: 1,
      limit: 10,
      totalItems: items.length,
      totalPages: items.length > 0 ? 1 : 0,
      ...overrides,
    },
  };
}

interface AdminHotelsTestApi {
  onFiltersChange(filters: HotelFiltersValue): void;
  onPageChange(page: number): void;
  onLimitChange(limit: number): void;
  editHotel(value: Hotel): void;
  toggleStatus(value: Hotel): void;
  deleteHotel(value: Hotel): void;
  retry(): void;
}

describe('AdminHotelsComponent', () => {
  let hotelsServiceMock: {
    list: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateStatus: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    hotelsServiceMock = {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateStatus: vi.fn(),
      delete: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AdminHotelsComponent],
      providers: [provideRouter([]), { provide: HotelsService, useValue: hotelsServiceMock }],
    }).compileComponents();

    router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function createComponent() {
    const fixture = TestBed.createComponent(AdminHotelsComponent);
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture;
  }

  it('carga los hoteles al iniciar con page=1 y limit=10 y los muestra en la tabla', () => {
    hotelsServiceMock.list.mockReturnValue(of(paginated()));

    const fixture = createComponent();

    const filter = hotelsServiceMock.list.mock.calls[0]?.[0] as HotelFilter;
    expect(filter.page).toBe(1);
    expect(filter.limit).toBe(10);
    expect(filter.search).toBeUndefined();
    expect(filter.status).toBeUndefined();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Hotel Central');
    expect(text).toContain('Activo');
  });

  it('aplica filtros y reinicia la página a 1', () => {
    hotelsServiceMock.list.mockReturnValue(of(paginated()));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as AdminHotelsTestApi;

    api.onFiltersChange({ search: 'central', status: 'INACTIVE' });

    const filter = hotelsServiceMock.list.mock.calls.at(-1)?.[0] as HotelFilter;
    expect(filter).toMatchObject({
      search: 'central',
      status: 'INACTIVE',
      page: 1,
      limit: 10,
    });
  });

  it('cambia de página conservando los filtros activos', () => {
    hotelsServiceMock.list.mockReturnValue(of(paginated()));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as AdminHotelsTestApi;

    api.onFiltersChange({ search: 'central', status: 'ACTIVE' });
    api.onPageChange(2);

    const filter = hotelsServiceMock.list.mock.calls.at(-1)?.[0] as HotelFilter;
    expect(filter).toMatchObject({
      search: 'central',
      status: 'ACTIVE',
      page: 2,
      limit: 10,
    });
  });

  it('cambia el tamaño de página y vuelve a la página 1', () => {
    hotelsServiceMock.list.mockReturnValue(of(paginated()));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as AdminHotelsTestApi;

    api.onPageChange(3);
    api.onLimitChange(20);

    const filter = hotelsServiceMock.list.mock.calls.at(-1)?.[0] as HotelFilter;
    expect(filter).toMatchObject({ page: 1, limit: 20 });
  });

  it('activa/desactiva un hotel y recarga la lista', () => {
    hotelsServiceMock.list.mockReturnValue(of(paginated()));
    hotelsServiceMock.updateStatus.mockReturnValue(of({ ...hotel, status: 'INACTIVE' }));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as AdminHotelsTestApi;

    api.toggleStatus(hotel);

    expect(hotelsServiceMock.updateStatus).toHaveBeenCalledWith(hotel.id, 'INACTIVE');
    expect(toast.success).toHaveBeenCalledWith('Hotel desactivado');
    expect(hotelsServiceMock.list).toHaveBeenCalledTimes(2);
  });

  it('elimina un hotel y recarga la lista', () => {
    hotelsServiceMock.list.mockReturnValue(of(paginated()));
    hotelsServiceMock.delete.mockReturnValue(of(undefined));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as AdminHotelsTestApi;

    api.deleteHotel(hotel);

    expect(hotelsServiceMock.delete).toHaveBeenCalledWith(hotel.id);
    expect(toast.success).toHaveBeenCalledWith('Hotel eliminado');
    expect(hotelsServiceMock.list).toHaveBeenCalledTimes(2);
  });

  it('navega a la edición del hotel', () => {
    hotelsServiceMock.list.mockReturnValue(of(paginated()));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as AdminHotelsTestApi;

    api.editHotel(hotel);

    expect(navigateSpy).toHaveBeenCalledWith(['/admin/hotels', hotel.id, 'edit']);
  });

  it('muestra el estado vacío cuando no hay resultados', () => {
    hotelsServiceMock.list.mockReturnValue(
      of(paginated([], { page: 1, limit: 10, totalItems: 0, totalPages: 0 })),
    );

    const fixture = createComponent();

    expect(fixture.nativeElement.textContent as string).toContain('No hay hoteles');
  });

  it('muestra el estado de error y permite reintentar', () => {
    hotelsServiceMock.list.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            statusText: 'Server Error',
            error: { message: 'Error interno del servidor' },
          }),
      ),
    );
    hotelsServiceMock.list.mockReturnValueOnce(of(paginated()));

    const fixture = createComponent();
    expect(fixture.nativeElement.textContent as string).toContain(
      'No se pudieron cargar los hoteles',
    );
    expect(fixture.nativeElement.textContent as string).toContain('Error interno del servidor');

    const api = fixture.componentInstance as unknown as AdminHotelsTestApi;
    api.retry();
    fixture.detectChanges();
    fixture.detectChanges();

    expect(hotelsServiceMock.list).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent as string).toContain('Hotel Central');
  });
});

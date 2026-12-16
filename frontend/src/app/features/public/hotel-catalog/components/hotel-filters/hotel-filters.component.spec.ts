import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotelFilterOptions } from '../../../../hotels/models/hotel-filter-options.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import {
  DEFAULT_HOTEL_CATALOG_FILTERS,
  type HotelAdvancedFiltersValue,
  type HotelCatalogFiltersValue,
} from '../../models/hotel-catalog-filters.model';
import { HotelFiltersComponent } from './hotel-filters.component';

const options: HotelFilterOptions = {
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

function filters(
  overrides: Partial<HotelCatalogFiltersValue> = {},
): HotelCatalogFiltersValue {
  return { ...DEFAULT_HOTEL_CATALOG_FILTERS, ...overrides };
}

function checkboxByLabel(root: HTMLElement, text: string): HTMLInputElement {
  const labels = Array.from(root.querySelectorAll('label'));
  const label = labels.find((element) => element.textContent?.includes(text));
  const input = label?.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
  if (!input) {
    throw new Error(`No se encontró el checkbox ${text}`);
  }
  return input;
}

function buttonByText(root: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(root.querySelectorAll('button')).find((element) =>
    element.textContent?.includes(text),
  );
  if (!button) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  return button as HTMLButtonElement;
}

describe('HotelFiltersComponent', () => {
  let hotelsService: { getFilterOptions: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    hotelsService = {
      getFilterOptions: vi.fn().mockReturnValue(of(options)),
    };

    await TestBed.configureTestingModule({
      imports: [HotelFiltersComponent],
      providers: [{ provide: HotelsService, useValue: hotelsService }],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function create(
    value: HotelCatalogFiltersValue = filters(),
  ) {
    const fixture = TestBed.createComponent(HotelFiltersComponent);
    fixture.componentRef.setInput('filters', value);
    fixture.componentRef.setInput('idPrefix', 'test');
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture;
  }

  it('sincroniza tipos, servicios, categoría, puntuación y precios desde la URL', () => {
    const fixture = create(
      filters({
        accommodationTypes: ['HOTEL', 'RESORT'],
        amenities: ['WIFI', 'POOL'],
        minPrice: 150000,
        maxPrice: 300000,
        minStarCategory: 4,
        minGuestScore: 8,
      }),
    );
    const element = fixture.nativeElement as HTMLElement;

    expect(checkboxByLabel(element, 'Hotel').checked).toBe(true);
    expect(checkboxByLabel(element, 'Resort').checked).toBe(true);
    expect(checkboxByLabel(element, 'Wi-Fi gratis').checked).toBe(true);
    expect(checkboxByLabel(element, 'Piscina').checked).toBe(true);
    expect(buttonByText(element, '4 estrellas o más').getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(buttonByText(element, '8 o más').getAttribute('aria-pressed')).toBe('true');
    expect(
      (element.querySelector(
        'input[aria-label="Precio mínimo por noche"]',
      ) as HTMLInputElement).value,
    ).toBe('150000');
    expect(
      (element.querySelector(
        'input[aria-label="Precio máximo por noche"]',
      ) as HTMLInputElement).value,
    ).toBe('300000');
    expect(element.textContent).toContain('Wi-Fi gratis');
    expect(element.textContent).toContain('Desayuno incluido');
    expect(element.textContent).toContain('Parqueadero');
    expect(element.textContent).toContain('Aire acondicionado');
    expect(element.querySelectorAll('input[type="range"]').length).toBe(2);
  });

  it('emite cambios de tipo, servicios, categoría y puntuación', () => {
    const fixture = create();
    const element = fixture.nativeElement as HTMLElement;
    const received: HotelAdvancedFiltersValue[] = [];
    fixture.componentInstance.filtersChange.subscribe((value) => received.push(value));

    const hotel = checkboxByLabel(element, 'Hotel');
    hotel.checked = true;
    hotel.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(received.at(-1)).toMatchObject({ accommodationTypes: ['HOTEL'] });

    const pool = checkboxByLabel(element, 'Piscina');
    pool.checked = true;
    pool.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(received.at(-1)).toMatchObject({ amenities: ['POOL'] });

    buttonByText(element, '4 estrellas o más').click();
    fixture.detectChanges();
    expect(received.at(-1)?.minStarCategory).toBe(4);

    buttonByText(element, '9 o más').click();
    fixture.detectChanges();
    expect(received.at(-1)?.minGuestScore).toBe(9);
    expect(received.at(-1)).toMatchObject({
      accommodationTypes: ['HOTEL'],
      amenities: ['POOL'],
      minPrice: null,
      maxPrice: null,
    });
  });

  it('emite rangos de precio desde el slider y los inputs COP', () => {
    const fixture = create();
    const element = fixture.nativeElement as HTMLElement;
    const received: HotelAdvancedFiltersValue[] = [];
    fixture.componentInstance.filtersChange.subscribe((value) => received.push(value));

    const minSlider = element.querySelector(
      'input[aria-label="Precio mínimo por noche"]',
    ) as HTMLInputElement;
    minSlider.value = '200000';
    minSlider.dispatchEvent(new Event('input'));
    minSlider.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(received.at(-1)).toMatchObject({ minPrice: 200000, maxPrice: null });

    const maxInputs = Array.from(
      element.querySelectorAll('input[type="number"]'),
    ) as HTMLInputElement[];
    maxInputs[1].value = '400000';
    maxInputs[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(received.at(-1)).toMatchObject({ minPrice: 200000, maxPrice: 400000 });

    maxInputs[0].value = '50000';
    maxInputs[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(maxInputs[0].value).toBe('100000');
    expect(received.at(-1)).toMatchObject({ minPrice: null, maxPrice: 400000 });
  });

  it('emite resetRequested al pulsar Restablecer', () => {
    const fixture = create();
    const element = fixture.nativeElement as HTMLElement;
    let resetCount = 0;
    fixture.componentInstance.resetRequested.subscribe(() => {
      resetCount += 1;
    });

    buttonByText(element, 'Restablecer').click();
    expect(resetCount).toBe(1);
  });

  it('muestra el skeleton mientras carga las opciones', () => {
    const subject = new Subject<HotelFilterOptions>();
    hotelsService.getFilterOptions.mockReturnValue(subject);
    const fixture = create();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[aria-label="Cargando filtros"]')).not.toBeNull();

    subject.next(options);
    subject.complete();
    fixture.detectChanges();

    expect(element.querySelector('[aria-label="Cargando filtros"]')).toBeNull();
    expect(element.textContent).toContain('Precio por noche');
    expect(element.textContent).toContain('Piscina');
  });

  it('muestra el error de opciones y permite reintentar', () => {
    hotelsService.getFilterOptions
      .mockReturnValueOnce(throwError(() => new Error('sin conexión')))
      .mockReturnValueOnce(of(options));
    const fixture = create();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Opciones no disponibles');
    expect(element.textContent).toContain('No se pudieron cargar las opciones de filtro.');

    buttonByText(element, 'Reintentar').click();
    fixture.detectChanges();

    expect(hotelsService.getFilterOptions).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('Precio por noche');
  });

  it('muestra el estado vacío cuando no hay opciones de filtro', () => {
    hotelsService.getFilterOptions.mockReturnValue(
      of({
        priceRange: { minPrice: null, maxPrice: null },
        amenities: [],
        accommodationTypes: [],
        starCategories: [],
        guestScoreThresholds: [],
      }),
    );
    const fixture = create();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Sin opciones de filtro');
    expect(element.querySelector('input[type="range"]')).toBeNull();
  });
});

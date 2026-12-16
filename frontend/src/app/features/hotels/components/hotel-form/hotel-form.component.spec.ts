import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { HotelAmenityCatalogEntry } from '../../models/hotel-filter-options.model';
import type {
  Hotel,
  HotelAccommodationType,
} from '../../models/hotel.model';
import { HotelFormComponent, type HotelFormValue } from './hotel-form.component';

const amenityCatalog: HotelAmenityCatalogEntry[] = [
  { code: 'WIFI', name: 'Wi-Fi', isFilterable: true },
  { code: 'BREAKFAST', name: 'Desayuno', isFilterable: true },
  { code: 'SPA', name: 'Spa', isFilterable: false },
];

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
  status: 'INACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: null,
  priceFrom: null,
  currency: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

interface FormValues {
  name: string;
  description: string;
  address: string;
  city: string;
  country: string;
  accommodationType: HotelAccommodationType;
  starCategory: string;
}

function setInput(
  fixture: ComponentFixture<HotelFormComponent>,
  selector: string,
  value: string,
): void {
  const input = fixture.nativeElement.querySelector(selector) as
    | HTMLInputElement
    | HTMLTextAreaElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function setSelect(
  fixture: ComponentFixture<HotelFormComponent>,
  selector: string,
  value: string,
): void {
  const select = fixture.nativeElement.querySelector(selector) as HTMLSelectElement;
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

function setAmenity(
  fixture: ComponentFixture<HotelFormComponent>,
  code: string,
  checked: boolean,
): void {
  const input = fixture.nativeElement.querySelector(
    `input[data-amenity-code="${code}"]`,
  ) as HTMLInputElement;
  if (input.checked !== checked) {
    input.checked = checked;
    input.dispatchEvent(new Event('change'));
  }
  fixture.detectChanges();
}

function fillForm(
  fixture: ComponentFixture<HotelFormComponent>,
  overrides: Partial<FormValues> = {},
): void {
  const values: FormValues = {
    name: 'Hotel Nuevo',
    description: 'Descripción nueva',
    address: 'Calle 1',
    city: 'Cali',
    country: 'Colombia',
    accommodationType: 'HOTEL',
    starCategory: '',
    ...overrides,
  };

  setInput(fixture, '#hotel-name', values.name);
  setInput(fixture, '#hotel-description', values.description);
  setInput(fixture, '#hotel-address', values.address);
  setInput(fixture, '#hotel-city', values.city);
  setInput(fixture, '#hotel-country', values.country);
  setSelect(fixture, '#hotel-accommodation-type', values.accommodationType);
  setSelect(fixture, '#hotel-star-category', values.starCategory);
  setAmenity(fixture, 'WIFI', true);
  setAmenity(fixture, 'BREAKFAST', true);
  fixture.detectChanges();
}

function setStatus(fixture: ComponentFixture<HotelFormComponent>, status: string): void {
  setSelect(fixture, '#hotel-status', status);
  fixture.detectChanges();
}

function submitForm(fixture: ComponentFixture<HotelFormComponent>): void {
  const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
  form.dispatchEvent(new Event('submit'));
  fixture.detectChanges();
}

describe('HotelFormComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HotelFormComponent] }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('crea el componente', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('no emite el formulario vacío y muestra los errores de validación', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();
    const received: HotelFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => received.push(value));

    submitForm(fixture);

    expect(received).toEqual([]);
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('El nombre es obligatorio.');
    expect(text).toContain('La dirección es obligatoria.');
    expect(text).toContain('La ciudad es obligatoria.');
    expect(text).toContain('El país es obligatorio.');
  });

  it('emite valores normalizados, tipo, categoría y servicios seleccionados', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();
    const received: HotelFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => received.push(value));

    fillForm(fixture, {
      name: '  Hotel Nuevo  ',
      description: '  Descripción nueva  ',
      address: ' Calle 1 ',
      city: ' Cali ',
      country: ' Colombia ',
      starCategory: '5',
    });
    submitForm(fixture);

    expect(received).toEqual([
      {
        name: 'Hotel Nuevo',
        description: 'Descripción nueva',
        address: 'Calle 1',
        city: 'Cali',
        country: 'Colombia',
        accommodationType: 'HOTEL',
        starCategory: 5,
        amenityCodes: ['WIFI', 'BREAKFAST'],
        status: 'ACTIVE',
      },
    ]);
  });

  it('convierte descripción vacía en null y respeta tipo, categoría y estado', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();
    const received: HotelFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => received.push(value));

    fillForm(fixture, {
      description: '   ',
      accommodationType: 'APARTMENT',
      starCategory: '3',
    });
    setStatus(fixture, 'INACTIVE');
    submitForm(fixture);

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      description: null,
      accommodationType: 'APARTMENT',
      starCategory: 3,
      amenityCodes: ['WIFI', 'BREAKFAST'],
      status: 'INACTIVE',
    });
  });

  it('permite dejar la categoría sin definir y quitar servicios', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();
    const received: HotelFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => received.push(value));

    fillForm(fixture, { starCategory: '' });
    setAmenity(fixture, 'BREAKFAST', false);
    setAmenity(fixture, 'SPA', true);
    submitForm(fixture);

    expect(received[0]?.starCategory).toBeNull();
    expect(received[0]?.amenityCodes).toEqual(['WIFI', 'SPA']);
  });

  it('rechaza un nombre compuesto solo por espacios', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();
    const received: HotelFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => received.push(value));

    fillForm(fixture, { name: '   ' });
    submitForm(fixture);

    expect(received).toEqual([]);
    expect(fixture.nativeElement.textContent as string).toContain('El nombre es obligatorio.');
  });

  it('carga los valores iniciales en modo edición', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('hotel', hotel);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('#hotel-name') as HTMLInputElement).value).toBe(
      hotel.name,
    );
    expect(
      (fixture.nativeElement.querySelector('#hotel-description') as HTMLTextAreaElement).value,
    ).toBe(hotel.description);
    expect(
      (fixture.nativeElement.querySelector('#hotel-accommodation-type') as HTMLSelectElement).value,
    ).toBe('HOTEL');
    expect(
      (fixture.nativeElement.querySelector('#hotel-star-category') as HTMLSelectElement).value,
    ).toBe('4');
    expect((fixture.nativeElement.querySelector('#hotel-status') as HTMLSelectElement).value).toBe(
      'INACTIVE',
    );
    expect(
      (
        fixture.nativeElement.querySelector(
          'input[data-amenity-code="WIFI"]',
        ) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          'input[data-amenity-code="BREAKFAST"]',
        ) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          'input[data-amenity-code="SPA"]',
        ) as HTMLInputElement
      ).checked,
    ).toBe(false);
    expect(fixture.nativeElement.textContent as string).toContain('Filtrable');
  });

  it('deshabilita el botón y muestra spinner mientras se envía', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('hlm-spinner')).not.toBeNull();
  });

  it('emite cancel cuando se pulsa Cancelar', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('amenityCatalog', amenityCatalog);
    fixture.detectChanges();
    let cancelled = false;
    fixture.componentInstance.cancelled.subscribe(() => {
      cancelled = true;
    });

    const cancelButton = fixture.nativeElement.querySelector(
      'button[type="button"]',
    ) as HTMLButtonElement;
    cancelButton.click();
    fixture.detectChanges();

    expect(cancelled).toBe(true);
  });
});

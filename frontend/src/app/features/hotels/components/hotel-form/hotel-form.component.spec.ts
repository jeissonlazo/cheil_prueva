import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Hotel, HotelPropertyType } from '../../models/hotel.model';
import { HotelFormComponent, type HotelFormValue } from './hotel-form.component';

const hotel: Hotel = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Hotel Central',
  description: 'Hotel céntrico',
  address: 'Calle 10 # 20-30',
  city: 'Bogotá',
  country: 'Colombia',
  propertyType: 'HOTEL',
  amenities: ['Wi-Fi', 'Desayuno'],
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
  propertyType: HotelPropertyType;
  amenities: string;
}

function setInput(fixture: ComponentFixture<HotelFormComponent>, selector: string, value: string): void {
  const input = fixture.nativeElement.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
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
    propertyType: 'HOTEL',
    amenities: 'Wi-Fi, Desayuno',
    ...overrides,
  };

  setInput(fixture, '#hotel-name', values.name);
  setInput(fixture, '#hotel-description', values.description);
  setInput(fixture, '#hotel-address', values.address);
  setInput(fixture, '#hotel-city', values.city);
  setInput(fixture, '#hotel-country', values.country);
  setInput(fixture, '#hotel-amenities', values.amenities);
  setPropertyType(fixture, values.propertyType);
  fixture.detectChanges();
}

function setPropertyType(
  fixture: ComponentFixture<HotelFormComponent>,
  propertyType: HotelPropertyType,
): void {
  const select = fixture.nativeElement.querySelector(
    '#hotel-property-type',
  ) as HTMLSelectElement;
  select.value = propertyType;
  select.dispatchEvent(new Event('change'));
}

function setStatus(fixture: ComponentFixture<HotelFormComponent>, status: string): void {
  const select = fixture.nativeElement.querySelector('#hotel-status') as HTMLSelectElement;
  select.value = status;
  select.dispatchEvent(new Event('change'));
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
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('no emite el formulario vacío y muestra los errores de validación', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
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

  it('emite los valores normalizados y ACTIVE por defecto', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.detectChanges();
    const received: HotelFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => received.push(value));

    fillForm(fixture, {
      name: '  Hotel Nuevo  ',
      description: '  Descripción nueva  ',
      address: ' Calle 1 ',
      city: ' Cali ',
      country: ' Colombia ',
      amenities: '  Wi-Fi , Desayuno, ',
    });
    submitForm(fixture);

    expect(received).toEqual([
      {
        name: 'Hotel Nuevo',
        description: 'Descripción nueva',
        address: 'Calle 1',
        city: 'Cali',
        country: 'Colombia',
        propertyType: 'HOTEL',
        amenities: ['Wi-Fi', 'Desayuno'],
        status: 'ACTIVE',
      },
    ]);
  });

  it('convierte una descripción vacía en null y respeta el estado elegido', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.detectChanges();
    const received: HotelFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => received.push(value));

    fillForm(fixture, { description: '   ', propertyType: 'APARTMENT' });
    setStatus(fixture, 'INACTIVE');
    submitForm(fixture);

    expect(received).toHaveLength(1);
    expect(received[0]?.description).toBeNull();
    expect(received[0]?.propertyType).toBe('APARTMENT');
    expect(received[0]?.amenities).toEqual(['Wi-Fi', 'Desayuno']);
    expect(received[0]?.status).toBe('INACTIVE');
  });

  it('rechaza un nombre compuesto solo por espacios', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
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
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('#hotel-name') as HTMLInputElement).value).toBe(hotel.name);
    expect(
      (fixture.nativeElement.querySelector('#hotel-description') as HTMLTextAreaElement).value,
    ).toBe(hotel.description);
    expect((fixture.nativeElement.querySelector('#hotel-address') as HTMLInputElement).value).toBe(
      hotel.address,
    );
    expect((fixture.nativeElement.querySelector('#hotel-city') as HTMLInputElement).value).toBe(
      hotel.city,
    );
    expect((fixture.nativeElement.querySelector('#hotel-country') as HTMLInputElement).value).toBe(
      hotel.country,
    );
    expect(
      (fixture.nativeElement.querySelector('#hotel-property-type') as HTMLSelectElement).value,
    ).toBe('HOTEL');
    expect(
      (fixture.nativeElement.querySelector('#hotel-amenities') as HTMLInputElement).value,
    ).toBe('Wi-Fi, Desayuno');
    expect((fixture.nativeElement.querySelector('#hotel-status') as HTMLSelectElement).value).toBe(
      'INACTIVE',
    );
  });

  it('deshabilita el botón y muestra spinner mientras se envía', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('hlm-spinner')).not.toBeNull();
  });

  it('emite cancel cuando se pulsa Cancelar', () => {
    const fixture = TestBed.createComponent(HotelFormComponent);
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

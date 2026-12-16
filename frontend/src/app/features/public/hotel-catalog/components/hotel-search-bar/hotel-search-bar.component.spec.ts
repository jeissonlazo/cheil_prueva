import { TestBed } from '@angular/core/testing';
import type { FormGroup } from '@angular/forms';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { HotelSearchCriteria } from '../../models/hotel-catalog-filters.model';
import { HotelSearchBarComponent } from './hotel-search-bar.component';

interface SearchBarTestApi {
  form: FormGroup;
}

function criteria(overrides: Partial<HotelSearchCriteria> = {}): HotelSearchCriteria {
  return {
    destination: '',
    propertyType: 'HOTEL',
    checkIn: '',
    checkOut: '',
    adults: 2,
    children: 0,
    rooms: 1,
    ...overrides,
  };
}

describe('HotelSearchBarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HotelSearchBarComponent],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function create(initialCriteria: HotelSearchCriteria, cities: string[] = ['Cartagena']) {
    const fixture = TestBed.createComponent(HotelSearchBarComponent);
    fixture.componentRef.setInput('initialCriteria', initialCriteria);
    fixture.componentRef.setInput('cities', cities);
    fixture.detectChanges();
    return fixture;
  }

  it('carga los criterios iniciales, pestañas, fechas y huéspedes', () => {
    const fixture = create(
      criteria({
        destination: 'Cartagena',
        propertyType: 'RESORT',
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: 2,
        children: 1,
        rooms: 2,
      }),
    );
    const element = fixture.nativeElement as HTMLElement;

    expect((element.querySelector('#hotel-search-destination') as HTMLInputElement).value).toBe(
      'Cartagena',
    );
    expect(element.querySelector('button[aria-pressed="true"]')?.textContent).toContain('Resorts');
    expect(element.textContent).toContain('2 adultos · 1 niño · 2 habitaciones');
    expect(element.querySelectorAll('#hotel-search-cities option')).toHaveLength(1);
    expect(element.textContent).not.toContain('Completa la fecha de entrada');

    const checkInTrigger = element.querySelector('#hotel-search-checkin') as HTMLButtonElement;
    expect(checkInTrigger.textContent).not.toContain('Selecciona fecha');
  });

  it('emite la búsqueda con el destino normalizado y la pestaña seleccionada', () => {
    const fixture = create(
      criteria({
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: 2,
        children: 1,
        rooms: 2,
      }),
    );
    const element = fixture.nativeElement as HTMLElement;
    const received: HotelSearchCriteria[] = [];
    fixture.componentInstance.searchSubmit.subscribe((value) => received.push(value));

    const destination = element.querySelector('#hotel-search-destination') as HTMLInputElement;
    destination.value = '  Bogotá  ';
    destination.dispatchEvent(new Event('input'));

    const apartmentTab = Array.from(
      element.querySelectorAll('.hotel-search-bar__tab') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Apartamentos'));
    apartmentTab?.click();
    fixture.detectChanges();

    const form = element.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(received).toEqual([
      {
        destination: 'Bogotá',
        propertyType: 'APARTMENT',
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        adults: 2,
        children: 1,
        rooms: 2,
      },
    ]);
  });

  it('permite buscar sin fechas usando el botón de limpiar', () => {
    const fixture = create(
      criteria({
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
      }),
    );
    const element = fixture.nativeElement as HTMLElement;
    const received: HotelSearchCriteria[] = [];
    fixture.componentInstance.searchSubmit.subscribe((value) => received.push(value));

    const clearDates = Array.from(element.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Buscar sin fechas'),
    );
    expect(clearDates).toBeDefined();
    clearDates?.click();
    fixture.detectChanges();

    const form = element.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(received).toEqual([
      {
        destination: '',
        propertyType: 'HOTEL',
        checkIn: '',
        checkOut: '',
        adults: 2,
        children: 0,
        rooms: 1,
      },
    ]);
  });

  it('no emite si las fechas están incompletas o invertidas', () => {
    const fixture = create(criteria());
    const element = fixture.nativeElement as HTMLElement;
    const received: HotelSearchCriteria[] = [];
    fixture.componentInstance.searchSubmit.subscribe((value) => received.push(value));
    const api = fixture.componentInstance as unknown as SearchBarTestApi;
    const form = element.querySelector('form') as HTMLFormElement;

    api.form.patchValue({ checkIn: new Date(2099, 0, 10), checkOut: null });
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(received).toEqual([]);
    expect(element.textContent).toContain(
      'Completa la fecha de entrada y la fecha de salida.',
    );

    api.form.patchValue({ checkOut: new Date(2099, 0, 9) });
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(received).toEqual([]);
    expect(element.textContent).toContain(
      'La fecha de salida debe ser posterior a la fecha de entrada.',
    );
  });

  it('actualiza la ocupación desde el selector de huéspedes', async () => {
    const fixture = create(criteria());
    const element = fixture.nativeElement as HTMLElement;
    const received: HotelSearchCriteria[] = [];
    fixture.componentInstance.searchSubmit.subscribe((value) => received.push(value));

    (element.querySelector('#hotel-search-guests') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    const content = document.querySelector('[data-slot="popover-content"]') as HTMLElement | null;
    const addChild = content?.querySelector(
      'button[aria-label="Añadir niño"]',
    ) as HTMLButtonElement | null;
    expect(addChild).not.toBeNull();
    addChild?.click();
    fixture.detectChanges();

    (element.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(received).toEqual([
      {
        destination: '',
        propertyType: 'HOTEL',
        checkIn: '',
        checkOut: '',
        adults: 2,
        children: 1,
        rooms: 1,
      },
    ]);
  });
});

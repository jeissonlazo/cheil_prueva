import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { FormGroup } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomAvailabilityResponse } from '../../../../hotels/models/room-availability.model';
import { RoomsService } from '../../../../hotels/services/rooms.service';
import { AvailabilitySearchComponent } from './availability-search.component';

interface AvailabilitySearchTestApi {
  availabilityForm: FormGroup;
}

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

const hotelId = '11111111-1111-4111-8111-111111111111';

const availability: RoomAvailabilityResponse = {
  hotelId,
  checkIn: '2027-02-01',
  checkOut: '2027-02-03',
  guests: 3,
  rooms: 1,
  roomTypes: [
    {
      roomTypeId: 'type-1',
      name: 'Estándar',
      capacity: 3,
      basePrice: 180000,
      currency: 'COP',
      availableUnits: 2,
    },
    {
      roomTypeId: 'type-2',
      name: 'Suite',
      capacity: 4,
      basePrice: 400000,
      currency: 'COP',
      availableUnits: 0,
    },
  ],
};

describe('AvailabilitySearchComponent', () => {
  let roomsService: { getAvailability: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    roomsService = { getAvailability: vi.fn().mockReturnValue(of(availability)) };

    await TestBed.configureTestingModule({
      imports: [AvailabilitySearchComponent],
      providers: [{ provide: RoomsService, useValue: roomsService }],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function createComponent() {
    const fixture = TestBed.createComponent(AvailabilitySearchComponent);
    fixture.componentRef.setInput('hotelId', hotelId);
    fixture.detectChanges();
    return fixture;
  }

  function fillForm(
    fixture: ReturnType<typeof createComponent>,
    values: { checkIn: string; checkOut: string; guests: number; rooms?: number },
  ): void {
    const api = fixture.componentInstance as unknown as AvailabilitySearchTestApi;
    api.availabilityForm.patchValue({
      checkIn: parseLocalDate(values.checkIn),
      checkOut: parseLocalDate(values.checkOut),
      guests: values.guests,
      rooms: values.rooms ?? 1,
    });
    fixture.detectChanges();
  }

  function submit(fixture: ReturnType<typeof createComponent>): void {
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('abre el calendario del date picker y selecciona una fecha', async () => {
    const fixture = createComponent();
    const trigger = fixture.nativeElement.querySelector(
      '#public-availability-checkin',
    ) as HTMLButtonElement;

    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const popoverContent = document.querySelector(
      '[data-slot="popover-content"]',
    ) as HTMLElement | null;
    expect(popoverContent).not.toBeNull();
    expect(popoverContent?.classList.contains('bg-popover')).toBe(true);

    const cells = Array.from(
      document.querySelectorAll('button[brnCalendarCellButton]'),
    ) as HTMLButtonElement[];
    const selectable = cells.find(
      (cell) => !cell.disabled && cell.getAttribute('data-outside') === null,
    );
    expect(selectable).toBeDefined();

    selectable!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const api = fixture.componentInstance as unknown as AvailabilitySearchTestApi;
    expect(api.availabilityForm.controls['checkIn'].value).toBeInstanceOf(Date);
    expect(trigger.textContent).not.toContain('Selecciona la fecha');
  });

  it('no consulta si faltan fechas y muestra los errores requeridos', () => {
    const fixture = createComponent();

    submit(fixture);

    expect(roomsService.getAvailability).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Selecciona la fecha de entrada.');
    expect(fixture.nativeElement.textContent).toContain('Selecciona la fecha de salida.');
    expect(fixture.nativeElement.textContent).toContain('no constituye una reserva');
  });

  it('usa date pickers de Spartan en lugar de inputs de fecha nativos', () => {
    const fixture = createComponent();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('hlm-date-picker')).toHaveLength(2);
    expect(element.querySelector('input[type="date"]')).toBeNull();

    const checkInTrigger = element.querySelector('#public-availability-checkin') as HTMLElement;
    const checkOutTrigger = element.querySelector('#public-availability-checkout') as HTMLElement;
    expect(checkInTrigger.tagName.toLowerCase()).toBe('button');
    expect(checkOutTrigger.tagName.toLowerCase()).toBe('button');
    expect(checkInTrigger.textContent).toContain('Selecciona la fecha');
    expect(checkOutTrigger.textContent).toContain('Selecciona la fecha');
  });

  it('rechaza un rango donde la salida no es posterior a la entrada', () => {
    const fixture = createComponent();
    fillForm(fixture, {
      checkIn: '2027-02-05',
      checkOut: '2027-02-03',
      guests: 2,
    });

    submit(fixture);

    expect(roomsService.getAvailability).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'La fecha de salida debe ser posterior a la fecha de entrada.',
    );
  });

  it('consulta la disponibilidad y muestra la tabla informativa', () => {
    const fixture = createComponent();
    fillForm(fixture, {
      checkIn: '2027-02-01',
      checkOut: '2027-02-03',
      guests: 3,
    });

    submit(fixture);

    expect(roomsService.getAvailability).toHaveBeenCalledWith(hotelId, {
      checkIn: '2027-02-01',
      checkOut: '2027-02-03',
      guests: 3,
      rooms: 1,
    });
    expect(fixture.nativeElement.textContent).toContain(
      'Del 2027-02-01 al 2027-02-03 para 3 huéspedes en 1 habitación.',
    );
    expect(fixture.nativeElement.textContent).toContain('Estándar');
    expect(fixture.nativeElement.textContent).toContain('Suite');
    expect(fixture.nativeElement.textContent).toContain('Disponibles');
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('envía las habitaciones seleccionadas', () => {
    const fixture = createComponent();
    fillForm(fixture, {
      checkIn: '2027-02-01',
      checkOut: '2027-02-03',
      guests: 4,
      rooms: 2,
    });

    submit(fixture);

    expect(roomsService.getAvailability).toHaveBeenCalledWith(hotelId, {
      checkIn: '2027-02-01',
      checkOut: '2027-02-03',
      guests: 4,
      rooms: 2,
    });
  });

  it('prellena y consulta automáticamente si recibe una búsqueda previa', () => {
    const fixture = TestBed.createComponent(AvailabilitySearchComponent);
    fixture.componentRef.setInput('hotelId', hotelId);
    fixture.componentRef.setInput('initialQuery', {
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 4,
      rooms: 2,
    });
    fixture.detectChanges();

    expect(roomsService.getAvailability).toHaveBeenCalledWith(hotelId, {
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 4,
      rooms: 2,
    });
    const api = fixture.componentInstance as unknown as AvailabilitySearchTestApi;
    expect(api.availabilityForm.controls['guests'].value).toBe(4);
    expect(api.availabilityForm.controls['rooms'].value).toBe(2);
  });

  it('muestra el error del servidor', () => {
    roomsService.getAvailability.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { message: 'Las fechas no son válidas.' },
          }),
      ),
    );
    const fixture = createComponent();
    fillForm(fixture, {
      checkIn: '2027-02-01',
      checkOut: '2027-02-03',
      guests: 2,
    });

    submit(fixture);

    expect(fixture.nativeElement.textContent).toContain('Las fechas no son válidas.');
  });
});

import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomAvailabilityResponse } from '../../../../hotels/models/room-availability.model';
import { RoomsService } from '../../../../hotels/services/rooms.service';
import { AvailabilitySearchComponent } from './availability-search.component';

const hotelId = '11111111-1111-4111-8111-111111111111';

const availability: RoomAvailabilityResponse = {
  hotelId,
  checkIn: '2027-02-01',
  checkOut: '2027-02-03',
  guests: 3,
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
    values: { checkIn: string; checkOut: string; guests: string },
  ): void {
    const checkIn = fixture.nativeElement.querySelector(
      '#public-availability-checkin',
    ) as HTMLInputElement;
    checkIn.value = values.checkIn;
    checkIn.dispatchEvent(new Event('input'));

    const checkOut = fixture.nativeElement.querySelector(
      '#public-availability-checkout',
    ) as HTMLInputElement;
    checkOut.value = values.checkOut;
    checkOut.dispatchEvent(new Event('input'));

    const guests = fixture.nativeElement.querySelector(
      '#public-availability-guests',
    ) as HTMLInputElement;
    guests.value = values.guests;
    guests.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(fixture: ReturnType<typeof createComponent>): void {
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('no consulta si faltan fechas y muestra los errores requeridos', () => {
    const fixture = createComponent();

    submit(fixture);

    expect(roomsService.getAvailability).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Selecciona la fecha de entrada.');
    expect(fixture.nativeElement.textContent).toContain('Selecciona la fecha de salida.');
    expect(fixture.nativeElement.textContent).toContain('no constituye una reserva');
  });

  it('rechaza un rango donde la salida no es posterior a la entrada', () => {
    const fixture = createComponent();
    fillForm(fixture, {
      checkIn: '2027-02-05',
      checkOut: '2027-02-03',
      guests: '2',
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
      guests: '3',
    });

    submit(fixture);

    expect(roomsService.getAvailability).toHaveBeenCalledWith(hotelId, {
      checkIn: '2027-02-01',
      checkOut: '2027-02-03',
      guests: 3,
    });
    expect(fixture.nativeElement.textContent).toContain(
      'Del 2027-02-01 al 2027-02-03 para 3 huéspedes.',
    );
    expect(fixture.nativeElement.textContent).toContain('Estándar');
    expect(fixture.nativeElement.textContent).toContain('Suite');
    expect(fixture.nativeElement.textContent).toContain('Disponibles');
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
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
      guests: '2',
    });

    submit(fixture);

    expect(fixture.nativeElement.textContent).toContain('Las fechas no son válidas.');
  });
});

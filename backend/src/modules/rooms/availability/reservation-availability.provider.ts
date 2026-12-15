import { Injectable } from '@nestjs/common';
import type { DateRange } from './reservation-overlap.js';

export interface ReservationBlock extends DateRange {
  roomUnitId: string;
}

/**
 * Fuente de reservas activas para la consulta de disponibilidad.
 *
 * v1 no tiene modelo Reservation: este proveedor devuelve una lista vacía.
 * Al incorporar reservas, se implementa con reservas activas cuyo rango se
 * solape con [checkIn, checkOut):
 *   reservation.checkIn < requested.checkOut && reservation.checkOut > requested.checkIn
 */
export interface ReservationAvailabilityProvider {
  findActiveBlocks(hotelId: string): Promise<ReservationBlock[]>;
}

export const RESERVATION_AVAILABILITY_PROVIDER = Symbol(
  'RESERVATION_AVAILABILITY_PROVIDER',
);

@Injectable()
export class NoReservationsAvailabilityProvider implements ReservationAvailabilityProvider {
  async findActiveBlocks(): Promise<ReservationBlock[]> {
    return [];
  }
}

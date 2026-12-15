export interface DateRange {
  checkIn: Date;
  checkOut: Date;
}

/**
 * Solapamiento de intervalos semiabiertos [checkIn, checkOut).
 * Una reserva que termina justo cuando empieza la consulta no bloquea la unidad.
 */
export function rangesOverlap(existing: DateRange, requested: DateRange): boolean {
  return (
    existing.checkIn.getTime() < requested.checkOut.getTime() &&
    existing.checkOut.getTime() > requested.checkIn.getTime()
  );
}

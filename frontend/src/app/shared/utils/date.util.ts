const displayDateFormatter = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** Formatea una fecha local como dd/mm/aaaa para mostrarla en el date picker. */
export function formatDateDisplay(date: Date): string {
  return displayDateFormatter.format(date);
}

/** Convierte una fecha local a YYYY-MM-DD, formato que espera la API. */
export function toApiDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Devuelve una fecha nueva con los días indicados sumados (sin mutar la original). */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** Medianoche de hoy, usada como fecha mínima seleccionable. */
export function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

const displayDateFormatter = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const shortWeekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const shortMonths = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** Formatea una fecha local como dd/mm/aaaa para mostrarla en el date picker. */
export function formatDateDisplay(date: Date): string {
  return displayDateFormatter.format(date);
}

/** Formatea una fecha local como “Vie, 18 dic” para la barra de búsqueda. */
export function formatDateShort(date: Date): string {
  return `${shortWeekdays[date.getDay()]}, ${date.getDate()} ${shortMonths[date.getMonth()]}`;
}

/** Convierte YYYY-MM-DD (API) a Date local; devuelve null si no es una fecha real. */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

/** Próximo viernes y domingo (fechas por defecto de la portada). */
export function nextWeekendRange(reference: Date = new Date()): {
  checkIn: Date;
  checkOut: Date;
} {
  const today = new Date(reference);
  today.setHours(0, 0, 0, 0);
  const daysUntilFriday = (5 - today.getDay() + 7) % 7;
  const checkIn = addDays(today, daysUntilFriday);
  return { checkIn, checkOut: addDays(checkIn, 2) };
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

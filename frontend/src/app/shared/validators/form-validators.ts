import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Considera vacío un valor que solo contiene espacios. */
export const notBlankValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { required: true };
};

/** Exige que la fecha de salida (`checkOut`) sea posterior a la de entrada (`checkIn`). */
export const dateRangeValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const checkIn: unknown = control.get('checkIn')?.value;
  const checkOut: unknown = control.get('checkOut')?.value;

  if (!(checkIn instanceof Date) || !(checkOut instanceof Date)) {
    return null;
  }

  return checkOut.getTime() > checkIn.getTime() ? null : { dateRange: true };
};

/**
 * Variante para fechas opcionales: ambas vacías es válido; si se indica una
 * sola fecha se marca `incompleteDateRange`; si ambas están presentes exige
 * que la salida sea posterior a la entrada.
 */
export const optionalDateRangeValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const checkIn: unknown = control.get('checkIn')?.value;
  const checkOut: unknown = control.get('checkOut')?.value;
  const hasCheckIn = checkIn instanceof Date;
  const hasCheckOut = checkOut instanceof Date;

  if (!hasCheckIn && !hasCheckOut) {
    return null;
  }
  if (!hasCheckIn || !hasCheckOut) {
    return { incompleteDateRange: true };
  }

  return checkOut.getTime() > checkIn.getTime() ? null : { dateRange: true };
};

/**
 * Verifica que el control coincida con otro control del mismo grupo.
 * Devuelve el error `passwordMismatch` cuando los valores no coinciden.
 */
export function matchesControlValidator(targetControlName: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value: unknown = control.value;
    if (typeof value !== 'string' || value.length === 0) {
      return null;
    }

    const target: unknown = control.parent?.get(targetControlName)?.value;
    return target === value ? null : { passwordMismatch: true };
  };
}

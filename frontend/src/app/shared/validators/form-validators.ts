import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Considera vacío un valor que solo contiene espacios. */
export const notBlankValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { required: true };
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

import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../auth.store';
import { AuthService } from '../services/auth.service';

/**
 * Garantiza una sesión válida antes de continuar:
 * - reutiliza el access token vigente;
 * - si falta o expiró, intenta renovarlo con la cookie de refresh.
 *
 * Los guards que la llaman pueden ejecutarse en paralelo: `AuthService.refresh()`
 * comparte una sola petición, así que todos esperan el mismo resultado.
 */
export async function ensureSession(): Promise<boolean> {
  const store = inject(AuthStore);

  if (store.isAuthenticated() && !store.isTokenExpired()) {
    return true;
  }

  store.clear();

  const authService = inject(AuthService);
  try {
    await firstValueFrom(authService.refresh());
    return true;
  } catch {
    store.clear();
    return false;
  }
}

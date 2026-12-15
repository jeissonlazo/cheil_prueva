import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../auth.store';
import { AuthService } from '../services/auth.service';

/**
 * Exige una sesión válida; si el access token falta o expiró intenta renovarlo
 * con la cookie de refresh. Si no es posible, redirige a /login conservando la URL.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const store = inject(AuthStore);
  const router = inject(Router);

  if (store.isAuthenticated() && !store.isTokenExpired()) {
    return true;
  }

  store.clear();

  const authService = inject(AuthService);
  try {
    await firstValueFrom(authService.refresh());
    return true;
  } catch {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }
};

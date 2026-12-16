import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { ensureSession } from './ensure-session';

/**
 * Exige una sesión válida. Si el access token falta o expiró intenta renovarlo
 * con la cookie de refresh; si no es posible, redirige a /login conservando la URL.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);

  if (await ensureSession()) {
    return true;
  }

  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

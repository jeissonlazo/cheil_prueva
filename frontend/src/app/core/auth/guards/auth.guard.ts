import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthStore } from '../auth.store';

/** Exige una sesión válida; si no, redirige a /login conservando la URL intentada. */
export const authGuard: CanActivateFn = (_route, state) => {
  const store = inject(AuthStore);
  const router = inject(Router);

  if (store.isAuthenticated() && !store.isTokenExpired()) {
    return true;
  }

  store.clear();
  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

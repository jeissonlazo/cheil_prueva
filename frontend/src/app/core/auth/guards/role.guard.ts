import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthStore } from '../auth.store';
import type { UserRole } from '../models/authenticated-user.model';

/**
 * Restringe una ruta a los roles declarados en `route.data['roles']`.
 * Si la ruta es administrativa y el usuario es USER, redirige al inicio público.
 */
export const roleGuard: CanActivateFn = (route, state) => {
  const store = inject(AuthStore);
  const router = inject(Router);

  if (!store.isAuthenticated() || store.isTokenExpired()) {
    store.clear();
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }

  const requiredRoles = route.data['roles'] as readonly UserRole[] | undefined;
  if (!requiredRoles || requiredRoles.length === 0) {
    return true;
  }

  const user = store.user();
  if (!user || !requiredRoles.includes(user.role)) {
    return router.createUrlTree(['/']);
  }

  return true;
};

import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthStore } from '../auth.store';
import type { UserRole } from '../models/authenticated-user.model';
import { ensureSession } from './ensure-session';

/**
 * Exige sesión válida (renovándola si hace falta) y restringe la ruta a los
 * roles declarados en `route.data['roles']`. Un USER en una ruta ADMIN vuelve
 * al inicio público.
 */
export const roleGuard: CanActivateFn = async (route, state) => {
  const store = inject(AuthStore);
  const router = inject(Router);

  if (!(await ensureSession())) {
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

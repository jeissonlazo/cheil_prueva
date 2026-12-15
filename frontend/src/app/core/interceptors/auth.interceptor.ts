import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../auth/auth.store';
import type { AuthResponse } from '../auth/models/auth-response.model';
import { AuthService } from '../auth/services/auth.service';

const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/verify-reset-code',
  '/auth/reset-password',
  '/auth/refresh',
  '/auth/logout',
];

/**
 * Adjunta `Authorization: Bearer <token>` a las peticiones a la API (excepto las
 * rutas públicas de autenticación). Ante un 401 intenta renovar el access token
 * con `/auth/refresh` y reintenta la petición original una sola vez; si la
 * renovación falla, limpia la sesión y redirige a /login.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(AuthStore);
  const router = inject(Router);
  const authService = inject(AuthService);

  const isApiRequest = request.url.startsWith(environment.apiUrl);
  const isPublicAuthRequest =
    isApiRequest &&
    PUBLIC_AUTH_PATHS.some((path) => request.url.startsWith(`${environment.apiUrl}${path}`));
  const token = store.accessToken();

  const requestWithToken =
    token && isApiRequest && !isPublicAuthRequest && !request.headers.has('Authorization')
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  const redirectToLogin = (): void => {
    const currentUrl = router.url;
    const isOnLogin = currentUrl.startsWith('/login');
    const isPublicRoot = currentUrl === '/' || currentUrl === '';

    if (!isOnLogin && !isPublicRoot) {
      void router.navigate(['/login'], {
        queryParams: { returnUrl: currentUrl },
        replaceUrl: true,
      });
    }
  };

  return next(requestWithToken).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      // No se renueva con las propias rutas de autenticación.
      if (isPublicAuthRequest) {
        store.clear();
        return throwError(() => error);
      }

      return authService.refresh().pipe(
        switchMap((response: AuthResponse) =>
          next(
            request.clone({
              setHeaders: { Authorization: `Bearer ${response.accessToken}` },
            }),
          ),
        ),
        catchError((refreshError: unknown) => {
          store.clear();
          redirectToLogin();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};

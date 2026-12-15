import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../auth/auth.store';

const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/verify-reset-code',
  '/auth/reset-password',
];

/**
 * Adjunta `Authorization: Bearer <token>` a las peticiones a la API
 * (excepto las rutas públicas de autenticación) y, ante un 401, limpia la sesión
 * y redirige a /login.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(AuthStore);
  const router = inject(Router);

  const isApiRequest = request.url.startsWith(environment.apiUrl);
  const isPublicAuthRequest =
    isApiRequest &&
    PUBLIC_AUTH_PATHS.some((path) => request.url.startsWith(`${environment.apiUrl}${path}`));
  const token = store.accessToken();

  const requestWithToken =
    token && isApiRequest && !isPublicAuthRequest && !request.headers.has('Authorization')
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(requestWithToken).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        store.clear();

        const currentUrl = router.url;
        const isOnLogin = currentUrl.startsWith('/login');
        const isPublicRoot = currentUrl === '/' || currentUrl === '';

        if (!isOnLogin && !isPublicRoot) {
          void router.navigate(['/login'], {
            queryParams: { returnUrl: currentUrl },
            replaceUrl: true,
          });
        }
      }

      return throwError(() => error);
    }),
  );
};

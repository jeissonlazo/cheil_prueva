import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../auth/auth.store';
import type { AuthenticatedUser } from '../auth/models/authenticated-user.model';
import { authInterceptor } from './auth.interceptor';

function makeJwt(expSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'user-id', role: 'ADMIN', exp: expSeconds }));
  return `${header}.${payload}.signature`;
}

const user: AuthenticatedUser = {
  id: 'user-id',
  email: 'admin@nts.local',
  firstName: 'Admin',
  lastName: 'NTS',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const validToken = makeJwt(Math.floor(Date.now() / 1000) + 3600);

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let store: AuthStore;
  let routerMock: { url: string; navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    sessionStorage.clear();
    routerMock = { url: '/admin', navigate: vi.fn().mockResolvedValue(true) };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerMock },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    store = TestBed.inject(AuthStore);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('adjunta Authorization: Bearer a las peticiones a la API', () => {
    store.setSession({ accessToken: validToken, user });

    http.get(`${environment.apiUrl}/hotels`).subscribe();

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels`);
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${validToken}`);
    request.flush({});
  });

  it('no adjunta el token a login', () => {
    store.setSession({ accessToken: validToken, user });

    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe();

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('no adjunta el token a las rutas públicas de recuperación de contraseña', () => {
    store.setSession({ accessToken: validToken, user });

    for (const path of [
      '/auth/forgot-password',
      '/auth/verify-reset-code',
      '/auth/reset-password',
    ]) {
      http.post(`${environment.apiUrl}${path}`, {}).subscribe();
      const request = httpMock.expectOne(`${environment.apiUrl}${path}`);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
  });

  it('ante un 401 limpia la sesión y redirige a /login conservando la URL', () => {
    store.setSession({ accessToken: validToken, user });

    http.get(`${environment.apiUrl}/hotels`).subscribe({ error: () => undefined });

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels`);
    request.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(store.isAuthenticated()).toBe(false);
    expect(routerMock.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/admin' },
      replaceUrl: true,
    });
  });

  it('ante un 401 estando ya en /login no vuelve a navegar', () => {
    routerMock.url = '/login';
    store.setSession({ accessToken: validToken, user });

    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe({ error: () => undefined });

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    request.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(store.isAuthenticated()).toBe(false);
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });
});

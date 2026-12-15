import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { AuthStore } from '../auth.store';
import type { AuthResponse } from '../models/auth-response.model';
import type { AuthenticatedUser } from '../models/authenticated-user.model';
import { AuthService } from './auth.service';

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
const expiredToken = makeJwt(Math.floor(Date.now() / 1000) - 60);

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let store: AuthStore;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    store = TestBed.inject(AuthStore);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('inicia sesión, guarda el token y el usuario', () => {
    const response: AuthResponse = {
      accessToken: validToken,
      tokenType: 'Bearer',
      expiresIn: '15m',
      user,
    };
    let received: AuthResponse | undefined;

    service.login({ email: 'admin@nts.local', password: 'Password123!' }).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ email: 'admin@nts.local', password: 'Password123!' });
    request.flush(response);

    expect(received).toEqual(response);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.isAdmin()).toBe(true);
  });

  it('registra un usuario y guarda la sesión devuelta', () => {
    const registeredUser: AuthenticatedUser = {
      ...user,
      id: 'nuevo-user-id',
      email: 'nuevo@nts.local',
      firstName: 'Nuevo',
      lastName: 'Usuario',
      role: 'USER',
    };
    const response: AuthResponse = {
      accessToken: validToken,
      tokenType: 'Bearer',
      expiresIn: '15m',
      user: registeredUser,
    };
    let received: AuthResponse | undefined;

    service
      .register({
        email: 'nuevo@nts.local',
        password: 'Password123!',
        firstName: 'Nuevo',
        lastName: 'Usuario',
      })
      .subscribe((result) => {
        received = result;
      });

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/register`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({
      email: 'nuevo@nts.local',
      password: 'Password123!',
      firstName: 'Nuevo',
      lastName: 'Usuario',
    });
    request.flush(response);

    expect(received).toEqual(response);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.user()?.role).toBe('USER');
    expect(store.isAdmin()).toBe(false);
  });

  it('solicita el código de recuperación de contraseña', () => {
    let received: { message: string } | undefined;

    service.forgotPassword({ email: 'user@nts.local' }).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/forgot-password`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'user@nts.local' });
    request.flush({
      message: 'Si el correo está registrado, recibirás un código de recuperación.',
    });

    expect(received).toEqual({
      message: 'Si el correo está registrado, recibirás un código de recuperación.',
    });
  });

  it('verifica el código de recuperación', () => {
    let received: { valid: true } | undefined;

    service.verifyResetCode({ email: 'user@nts.local', code: '12345' }).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/verify-reset-code`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'user@nts.local', code: '12345' });
    request.flush({ valid: true });

    expect(received).toEqual({ valid: true });
  });

  it('cambia la contraseña con el código de recuperación', () => {
    let received: { message: string } | undefined;

    service
      .resetPassword({
        email: 'user@nts.local',
        code: '12345',
        newPassword: 'NuevaClave123!',
      })
      .subscribe((result) => {
        received = result;
      });

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/reset-password`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'user@nts.local',
      code: '12345',
      newPassword: 'NuevaClave123!',
    });
    request.flush({ message: 'Contraseña actualizada correctamente' });

    expect(received).toEqual({ message: 'Contraseña actualizada correctamente' });
  });

  it('consulta el usuario actual en /auth/me', () => {
    let received: AuthenticatedUser | undefined;

    service.getCurrentUser().subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    expect(request.request.method).toBe('GET');
    request.flush(user);

    expect(received).toEqual(user);
  });

  it('intenta renovar con la cookie al restaurar sin sesión local', async () => {
    const promise = service.restoreSession();
    const request = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    await promise;

    httpMock.expectNone(`${environment.apiUrl}/auth/me`);
    expect(store.isAuthenticated()).toBe(false);
  });

  it('renueva la sesión con la cookie al restaurar un token expirado', async () => {
    store.setSession({ accessToken: expiredToken, user });
    const refreshed: AuthResponse = {
      accessToken: validToken,
      tokenType: 'Bearer',
      expiresIn: '15m',
      user: { ...user, firstName: 'Renovado' },
    };

    const promise = service.restoreSession();
    const request = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    request.flush(refreshed);

    await promise;

    httpMock.expectNone(`${environment.apiUrl}/auth/me`);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.accessToken()).toBe(validToken);
    expect(store.user()?.firstName).toBe('Renovado');
  });

  it('comparte una sola petición de refresh entre llamadas concurrentes', () => {
    const received: AuthResponse[] = [];
    const response: AuthResponse = {
      accessToken: validToken,
      tokenType: 'Bearer',
      expiresIn: '15m',
      user,
    };

    service.refresh().subscribe((result) => received.push(result));
    service.refresh().subscribe((result) => received.push(result));

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(request.request.withCredentials).toBe(true);
    request.flush(response);

    expect(received).toHaveLength(2);
    expect(received[0]).toEqual(response);
    expect(store.isAuthenticated()).toBe(true);
  });

  it('restaura la sesión consultando /auth/me y actualiza el usuario', async () => {
    store.setSession({ accessToken: validToken, user });
    const updatedUser: AuthenticatedUser = { ...user, firstName: 'Actualizado' };

    const promise = service.restoreSession();
    const request = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    request.flush(updatedUser);
    await promise;

    expect(store.user()?.firstName).toBe('Actualizado');
    expect(store.isAuthenticated()).toBe(true);
  });

  it('limpia la sesión si /auth/me falla', async () => {
    store.setSession({ accessToken: validToken, user });

    const promise = service.restoreSession();
    const request = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
    request.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await promise;

    expect(store.isAuthenticated()).toBe(false);
  });

  it('en logout limpia la sesión local, revoca en backend y navega a /login', () => {
    store.setSession({ accessToken: validToken, user });
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    service.logout();

    expect(store.isAuthenticated()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);

    const request = httpMock.expectOne(`${environment.apiUrl}/auth/logout`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(null, { status: 204, statusText: 'No Content' });
  });
});

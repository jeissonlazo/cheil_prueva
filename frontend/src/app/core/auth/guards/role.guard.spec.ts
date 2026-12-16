import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  UrlTree,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../auth.store';
import type { AuthenticatedUser, UserRole } from '../models/authenticated-user.model';
import { AuthService } from '../services/auth.service';
import { roleGuard } from './role.guard';

const adminRoute = { data: { roles: ['ADMIN'] } } as unknown as ActivatedRouteSnapshot;
const openRoute = { data: {} } as unknown as ActivatedRouteSnapshot;
const state = { url: '/admin' } as RouterStateSnapshot;

interface StoreMockOptions {
  isAuthenticated?: boolean;
  isTokenExpired?: boolean;
  role?: UserRole;
}

function createStoreMock(options: StoreMockOptions = {}) {
  const user = {
    id: 'user-id',
    email: 'user@nts.local',
    firstName: 'Test',
    lastName: 'User',
    role: options.role ?? 'ADMIN',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } satisfies AuthenticatedUser;

  return {
    isAuthenticated: vi.fn(() => options.isAuthenticated ?? true),
    isTokenExpired: vi.fn(() => options.isTokenExpired ?? false),
    user: vi.fn(() => user),
    clear: vi.fn(),
  };
}

function createAuthServiceMock(refreshFails = false) {
  return {
    refresh: vi.fn(() =>
      refreshFails
        ? throwError(() => new Error('Sesión no válida o expirada'))
        : of({ accessToken: 'new-token' }),
    ),
  };
}

function configure(options: StoreMockOptions = {}, refreshFails = false) {
  const store = createStoreMock(options);
  const authService = createAuthServiceMock(refreshFails);

  TestBed.configureTestingModule({
    providers: [
      { provide: AuthStore, useValue: store },
      { provide: AuthService, useValue: authService },
      provideRouter([]),
    ],
  });

  return { store, authService };
}

describe('roleGuard', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('permite a un ADMIN con sesión válida acceder a una ruta con roles ADMIN', async () => {
    const { authService } = configure({ role: 'ADMIN' });

    const result = await TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBe(true);
    expect(authService.refresh).not.toHaveBeenCalled();
  });

  it('rechaza a un USER con sesión válida en una ruta administrativa y lo redirige al inicio', async () => {
    const { authService } = configure({ role: 'USER' });
    const router = TestBed.inject(Router);

    const result = await TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
    expect(authService.refresh).not.toHaveBeenCalled();
  });

  it('redirige a /login con returnUrl si no hay sesión ni refresh válido', async () => {
    const { store, authService } = configure({ isAuthenticated: false }, true);
    const router = TestBed.inject(Router);

    const result = await TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin');
    expect(store.clear).toHaveBeenCalled();
    expect(authService.refresh).toHaveBeenCalledTimes(1);
  });

  it('renueva la sesión con la cookie y permite a un ADMIN cuando el access token expiró', async () => {
    const { authService } = configure({ isTokenExpired: true, role: 'ADMIN' });

    const result = await TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBe(true);
    expect(authService.refresh).toHaveBeenCalledTimes(1);
  });

  it('renueva la sesión con la cookie y permite entrar con sesión no cargada en memoria', async () => {
    const { authService } = configure({ isAuthenticated: false, role: 'ADMIN' }, false);

    const result = await TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBe(true);
    expect(authService.refresh).toHaveBeenCalledTimes(1);
  });

  it('redirige a /login cuando el token está expirado y el refresh falla', async () => {
    const { store, authService } = configure({ isTokenExpired: true }, true);
    const router = TestBed.inject(Router);

    const result = await TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin');
    expect(store.clear).toHaveBeenCalled();
    expect(authService.refresh).toHaveBeenCalledTimes(1);
  });

  it('permite el paso cuando la ruta no declara roles', async () => {
    configure({ role: 'USER' });

    const result = await TestBed.runInInjectionContext(() => roleGuard(openRoute, state));

    expect(result).toBe(true);
  });
});

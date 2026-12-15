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
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';

const route = {} as ActivatedRouteSnapshot;
const state = { url: '/admin' } as RouterStateSnapshot;

function createStoreMock(options: { isAuthenticated?: boolean; isTokenExpired?: boolean } = {}) {
  return {
    isAuthenticated: vi.fn(() => options.isAuthenticated ?? true),
    isTokenExpired: vi.fn(() => options.isTokenExpired ?? false),
    clear: vi.fn(),
  };
}

describe('authGuard', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('permite el acceso con sesión válida sin intentar refresh', async () => {
    const authService = { refresh: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: createStoreMock() },
        { provide: AuthService, useValue: authService },
        provideRouter([]),
      ],
    });

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBe(true);
    expect(authService.refresh).not.toHaveBeenCalled();
  });

  it('redirige a /login con returnUrl cuando no hay sesión ni refresh válido', async () => {
    const store = createStoreMock({ isAuthenticated: false });
    const authService = {
      refresh: vi.fn(() => throwError(() => new Error('Sesión no válida o expirada'))),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: store },
        { provide: AuthService, useValue: authService },
        provideRouter([]),
      ],
    });
    const router = TestBed.inject(Router);

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin');
    expect(store.clear).toHaveBeenCalled();
    expect(authService.refresh).toHaveBeenCalledTimes(1);
  });

  it('renueva la sesión con la cookie cuando el access token expiró', async () => {
    const store = createStoreMock({ isTokenExpired: true });
    const authService = {
      refresh: vi.fn(() => of({ accessToken: 'new-token' })),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: store },
        { provide: AuthService, useValue: authService },
        provideRouter([]),
      ],
    });

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBe(true);
    expect(store.clear).toHaveBeenCalled();
    expect(authService.refresh).toHaveBeenCalledTimes(1);
  });

  it('redirige a /login cuando el token está expirado y el refresh falla', async () => {
    const store = createStoreMock({ isTokenExpired: true });
    const authService = {
      refresh: vi.fn(() => throwError(() => new Error('Sesión no válida o expirada'))),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: store },
        { provide: AuthService, useValue: authService },
        provideRouter([]),
      ],
    });
    const router = TestBed.inject(Router);

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin');
    expect(store.clear).toHaveBeenCalled();
    expect(authService.refresh).toHaveBeenCalledTimes(1);
  });
});

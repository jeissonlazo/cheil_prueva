import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  UrlTree,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../auth.store';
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

  it('permite el acceso con sesión válida', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthStore, useValue: createStoreMock() }, provideRouter([])],
    });

    const result = TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBe(true);
  });

  it('redirige a /login con returnUrl cuando no hay sesión', () => {
    const store = createStoreMock({ isAuthenticated: false });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthStore, useValue: store }, provideRouter([])],
    });
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin');
    expect(store.clear).toHaveBeenCalled();
  });

  it('redirige a /login cuando el token está expirado', () => {
    const store = createStoreMock({ isTokenExpired: true });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthStore, useValue: store }, provideRouter([])],
    });
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin');
    expect(store.clear).toHaveBeenCalled();
  });
});

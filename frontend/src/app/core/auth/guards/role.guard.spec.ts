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
import type { AuthenticatedUser, UserRole } from '../models/authenticated-user.model';
import { roleGuard } from './role.guard';

const adminRoute = { data: { roles: ['ADMIN'] } } as unknown as ActivatedRouteSnapshot;
const openRoute = { data: {} } as unknown as ActivatedRouteSnapshot;
const state = { url: '/admin' } as RouterStateSnapshot;

function createStoreMock(options: {
  isAuthenticated?: boolean;
  isTokenExpired?: boolean;
  role?: UserRole;
}) {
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

describe('roleGuard', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('permite a un ADMIN acceder a una ruta con roles ADMIN', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthStore, useValue: createStoreMock({ role: 'ADMIN' }) }, provideRouter([])],
    });

    const result = TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBe(true);
  });

  it('rechaza a un USER en una ruta administrativa y lo redirige al inicio', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthStore, useValue: createStoreMock({ role: 'USER' }) }, provideRouter([])],
    });
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });

  it('redirige a /login si no hay sesión o el token expiró', () => {
    const store = createStoreMock({ isAuthenticated: false });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthStore, useValue: store }, provideRouter([])],
    });
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() => roleGuard(adminRoute, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin');
    expect(store.clear).toHaveBeenCalled();
  });

  it('permite el paso cuando la ruta no declara roles', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthStore, useValue: createStoreMock({ role: 'USER' }) }, provideRouter([])],
    });

    const result = TestBed.runInInjectionContext(() => roleGuard(openRoute, state));

    expect(result).toBe(true);
  });
});

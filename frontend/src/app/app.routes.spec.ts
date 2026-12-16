import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthStore } from './core/auth/auth.store';
import type { AuthenticatedUser, UserRole } from './core/auth/models/authenticated-user.model';
import { AuthService } from './core/auth/services/auth.service';
import { HotelsService } from './features/hotels/services/hotels.service';
import { routes } from './app.routes';

function makeToken(role: UserRole): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({ sub: 'user-id', role, exp: Math.floor(Date.now() / 1000) + 3600 }),
  );
  return `${header}.${payload}.signature`;
}

function makeUser(role: UserRole): AuthenticatedUser {
  return {
    id: 'user-id',
    email: role === 'ADMIN' ? 'admin@nts.local' : 'user@nts.local',
    firstName: 'Test',
    lastName: 'User',
    role,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

interface HarnessOptions {
  refresh?: () => unknown;
}

describe('rutas principales', () => {
  afterEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  async function createHarness(options: HarnessOptions = {}): Promise<RouterTestingHarness> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: AuthService,
          useValue: {
            refresh:
              options.refresh ?? (() => throwError(() => new Error('Sesión no válida o expirada'))),
          },
        },
        {
          provide: HotelsService,
          useValue: {
            list: () =>
              of({
                items: [],
                pagination: { page: 1, limit: 6, totalItems: 0, totalPages: 0 },
              }),
            listCities: () => of([]),
            getFilterOptions: () =>
              of({
                priceRange: { minPrice: 100000, maxPrice: 500000 },
                amenities: [],
                accommodationTypes: ['HOTEL'],
                starCategories: [5, 4, 3],
                guestScoreThresholds: [7, 8, 9],
              }),
          },
        },
      ],
    });
    return RouterTestingHarness.create();
  }

  it('muestra el layout público independiente en la portada', async () => {
    const harness = await createHarness();

    await harness.navigateByUrl('/');

    const element = harness.routeNativeElement;
    expect(element?.tagName.toLowerCase()).toBe('app-public-layout');
    expect(element?.querySelector('app-navbar')).toBeNull();
    expect(element?.querySelector('app-home')).not.toBeNull();
  });

  it('muestra el catálogo público dentro del layout público', async () => {
    const harness = await createHarness();

    await harness.navigateByUrl('/hotels');

    const element = harness.routeNativeElement;
    expect(element?.tagName.toLowerCase()).toBe('app-public-layout');
    expect(element?.querySelector('app-hotel-catalog')).not.toBeNull();
  });

  it('no muestra el navbar en las pantallas de autenticación', async () => {
    const harness = await createHarness();

    await harness.navigateByUrl('/login');

    const element = harness.routeNativeElement;
    expect(element?.tagName.toLowerCase()).toBe('app-login');
    expect(element?.querySelector('app-navbar')).toBeNull();
  });

  it('redirige al login al intentar entrar a /admin sin sesión', async () => {
    const harness = await createHarness();

    await harness.navigateByUrl('/admin');

    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-login');
  });

  it('redirige al login con returnUrl al intentar entrar a /admin/hotels sin sesión', async () => {
    const harness = await createHarness();

    await harness.navigateByUrl('/admin/hotels');

    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-login');
    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fadmin%2Fhotels');
  });

  it('redirige al inicio a un USER que intenta entrar a /admin/hotels', async () => {
    const harness = await createHarness();
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: makeToken('USER'), user: makeUser('USER') });

    await harness.navigateByUrl('/admin/hotels');

    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-public-layout');
  });

  it('permite a un ADMIN con sesión válida entrar al panel', async () => {
    const harness = await createHarness();
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: makeToken('ADMIN'), user: makeUser('ADMIN') });

    await harness.navigateByUrl('/admin');

    expect(harness.routeNativeElement?.querySelector('app-admin-dashboard')).not.toBeNull();
  });

  it('renueva la sesión con la cookie y permite a un ADMIN entrar al panel', async () => {
    const admin = makeUser('ADMIN');
    let store: AuthStore | undefined;
    const harness = await createHarness({
      refresh: () => {
        store = TestBed.inject(AuthStore);
        store.setSession({ accessToken: makeToken('ADMIN'), user: admin });
        return of({ accessToken: makeToken('ADMIN'), user: admin });
      },
    });

    await harness.navigateByUrl('/admin');

    expect(store?.isAdmin()).toBe(true);
    expect(harness.routeNativeElement?.querySelector('app-admin-dashboard')).not.toBeNull();
  });

  it('redirige al inicio a un USER que renueva su sesión al intentar entrar a /admin', async () => {
    const regularUser = makeUser('USER');
    const harness = await createHarness({
      refresh: () => {
        const store = TestBed.inject(AuthStore);
        store.setSession({ accessToken: makeToken('USER'), user: regularUser });
        return of({ accessToken: makeToken('USER'), user: regularUser });
      },
    });

    await harness.navigateByUrl('/admin');

    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-public-layout');
  });
});

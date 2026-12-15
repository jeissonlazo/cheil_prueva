import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthService } from './core/auth/services/auth.service';
import { HotelsService } from './features/hotels/services/hotels.service';
import { routes } from './app.routes';

describe('rutas principales', () => {
  afterEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  async function createHarness(): Promise<RouterTestingHarness> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        {
          provide: AuthService,
          useValue: {
            refresh: () => throwError(() => new Error('Sesión no válida o expirada')),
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
});

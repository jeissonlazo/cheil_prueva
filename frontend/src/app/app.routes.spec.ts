import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from './app.routes';

describe('rutas principales', () => {
  afterEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  async function createHarness(): Promise<RouterTestingHarness> {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient()],
    });
    return RouterTestingHarness.create();
  }

  it('muestra el navbar dentro del shell en la landing pública', async () => {
    const harness = await createHarness();

    await harness.navigateByUrl('/');

    const element = harness.routeNativeElement;
    expect(element?.tagName.toLowerCase()).toBe('app-shell');
    expect(element?.querySelector('app-navbar')).not.toBeNull();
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

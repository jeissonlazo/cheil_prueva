import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type Routes } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../core/auth/auth.store';
import type {
  AuthenticatedUser,
  UserRole,
} from '../../../core/auth/models/authenticated-user.model';
import { AuthService } from '../../../core/auth/services/auth.service';
import { NavbarComponent } from './navbar.component';

@Component({ selector: 'app-test-page', template: '' })
class TestPageComponent {}

const testRoutes: Routes = [{ path: '**', component: TestPageComponent }];

function makeUser(role: UserRole): AuthenticatedUser {
  return {
    id: 'user-id',
    email: role === 'ADMIN' ? 'admin@nts.local' : 'user@nts.local',
    firstName: role === 'ADMIN' ? 'Ana' : 'Luis',
    lastName: role === 'ADMIN' ? 'Admin' : 'Usuario',
    role,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('NavbarComponent', () => {
  let store: AuthStore;
  let authServiceMock: { logout: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    sessionStorage.clear();
    authServiceMock = { logout: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [provideRouter(testRoutes), { provide: AuthService, useValue: authServiceMock }],
    }).compileComponents();

    store = TestBed.inject(AuthStore);
  });

  afterEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  function signIn(role: UserRole): void {
    store.setSession({ accessToken: 'signed.jwt.token', user: makeUser(role) });
  }

  it('muestra marca y enlaces de sesión cuando no hay usuario', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a[href="/login"]')?.textContent).toContain('Iniciar sesión');
    expect(element.querySelector('a[href="/register"]')?.textContent).toContain('Crear cuenta');
    expect(element.querySelector('app-user-menu')).toBeNull();
    expect(element.querySelector('a[href="/admin/hotels"]')).toBeNull();
    expect(element.textContent).toContain('NTS Hoteles');
  });

  it('usa el icono de marca y los estilos de acción de sesión del diseño', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('header svg')).not.toBeNull();
    expect(element.querySelector('a[href="/login"]')?.classList.contains('nav-auth-link')).toBe(
      true,
    );
    expect(element.querySelector('a[href="/register"]')?.classList.contains('nav-auth-cta')).toBe(
      true,
    );
  });

  it('muestra el menú de usuario a un USER y no las opciones de administración', () => {
    signIn('USER');
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-user-menu')).not.toBeNull();
    expect(element.querySelector('a[href="/admin"]')).toBeNull();
    expect(element.querySelector('a[href="/admin/hotels"]')).toBeNull();
    expect(element.textContent).not.toContain('Gestión de hoteles');
    expect(element.querySelector('a[href="/login"]')).toBeNull();
  });

  it('muestra las opciones de administración a un ADMIN', () => {
    signIn('ADMIN');
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const panelLink = element.querySelector('a[href="/admin"]');
    const hotelsLink = element.querySelector('a[href="/admin/hotels"]');
    expect(panelLink?.textContent).toContain('Panel');
    expect(hotelsLink?.textContent).toContain('Gestión de hoteles');
    expect(element.querySelector('app-user-menu')).not.toBeNull();
  });

  it('actualiza el navbar al cerrar sesión en el store', () => {
    signIn('ADMIN');
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-user-menu')).not.toBeNull();

    store.clear();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-user-menu')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/login"]')).not.toBeNull();
  });

  it('marca el enlace activo según la URL actual', async () => {
    signIn('ADMIN');
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const element = fixture.nativeElement as HTMLElement;

    const homeLink = element.querySelector('a.nav-link[href="/"]') as HTMLElement;
    const panelLink = element.querySelector('a.nav-link[href="/admin"]') as HTMLElement;
    const hotelsLink = element.querySelector('a.nav-link[href="/admin/hotels"]') as HTMLElement;

    await router.navigateByUrl('/admin/hotels');
    fixture.detectChanges();

    expect(hotelsLink.classList.contains('nav-link--active')).toBe(true);
    expect(hotelsLink.getAttribute('aria-current')).toBe('page');
    expect(panelLink.classList.contains('nav-link--active')).toBe(false);
    expect(homeLink.classList.contains('nav-link--active')).toBe(false);

    await router.navigateByUrl('/admin');
    fixture.detectChanges();

    expect(panelLink.classList.contains('nav-link--active')).toBe(true);
    expect(panelLink.getAttribute('aria-current')).toBe('page');
    expect(hotelsLink.classList.contains('nav-link--active')).toBe(false);

    await router.navigateByUrl('/');
    fixture.detectChanges();

    expect(homeLink.classList.contains('nav-link--active')).toBe(true);
    expect(homeLink.getAttribute('aria-current')).toBe('page');
    expect(panelLink.classList.contains('nav-link--active')).toBe(false);
  });

  it('mantiene activo Gestión de hoteles en sus subrutas', async () => {
    signIn('ADMIN');
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    await TestBed.inject(Router).navigateByUrl('/admin/hotels/new');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const hotelsLink = element.querySelector('a.nav-link[href="/admin/hotels"]') as HTMLElement;
    const panelLink = element.querySelector('a.nav-link[href="/admin"]') as HTMLElement;
    expect(hotelsLink.classList.contains('nav-link--active')).toBe(true);
    expect(panelLink.classList.contains('nav-link--active')).toBe(false);
  });

  it('marca Inicio como activo solo en la landing', async () => {
    signIn('USER');
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const element = fixture.nativeElement as HTMLElement;
    const homeLink = element.querySelector('a.nav-link[href="/"]') as HTMLElement;

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(homeLink.classList.contains('nav-link--active')).toBe(true);

    await router.navigateByUrl('/admin');
    fixture.detectChanges();
    expect(homeLink.classList.contains('nav-link--active')).toBe(false);
  });
});

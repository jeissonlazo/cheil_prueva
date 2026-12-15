import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type Routes } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../auth/auth.store';
import type { AuthenticatedUser, UserRole } from '../auth/models/authenticated-user.model';
import { AuthService } from '../auth/services/auth.service';
import { PublicLayoutComponent } from './public-layout.component';

@Component({ selector: 'app-test-page', template: '' })
class TestPageComponent {}

const testRoutes: Routes = [
  { path: '', pathMatch: 'full', component: TestPageComponent },
  { path: 'hotels', component: TestPageComponent },
  { path: '**', component: TestPageComponent },
];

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

describe('PublicLayoutComponent', () => {
  let store: AuthStore;
  let authServiceMock: { logout: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    sessionStorage.clear();
    authServiceMock = { logout: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [provideRouter(testRoutes), { provide: AuthService, useValue: authServiceMock }],
    }).compileComponents();

    store = TestBed.inject(AuthStore);
  });

  afterEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('muestra marca con icono, enlaces públicos y acciones de sesión', () => {
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('header svg')).not.toBeNull();
    expect(element.textContent).toContain('NTS Hoteles');
    expect(element.querySelector('a[href="/hotels"]')?.textContent).toContain('Hoteles');

    const loginLink = element.querySelector('a[href="/login"]') as HTMLElement;
    const registerLink = element.querySelector('a[href="/register"]') as HTMLElement;
    expect(loginLink.textContent).toContain('Iniciar sesión');
    expect(loginLink.classList.contains('public-layout__auth-link')).toBe(true);
    expect(registerLink.textContent).toContain('Crear cuenta');
    expect(registerLink.classList.contains('public-layout__auth-cta')).toBe(true);
    expect(element.querySelector('app-user-menu')).toBeNull();
  });

  it('marca el enlace activo según la URL actual', async () => {
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const element = fixture.nativeElement as HTMLElement;
    const homeLink = element.querySelector('a.public-layout__link[href="/"]') as HTMLElement;
    const hotelsLink = element.querySelector(
      'a.public-layout__link[href="/hotels"]',
    ) as HTMLElement;

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(homeLink.classList.contains('public-layout__link--active')).toBe(true);
    expect(hotelsLink.classList.contains('public-layout__link--active')).toBe(false);

    await router.navigateByUrl('/hotels');
    fixture.detectChanges();
    expect(hotelsLink.classList.contains('public-layout__link--active')).toBe(true);
    expect(hotelsLink.getAttribute('aria-current')).toBe('page');
    expect(homeLink.classList.contains('public-layout__link--active')).toBe(false);

    await router.navigateByUrl('/hotels/abc');
    fixture.detectChanges();
    expect(hotelsLink.classList.contains('public-layout__link--active')).toBe(true);
  });

  it('muestra el menú de usuario cuando hay sesión', () => {
    store.setSession({ accessToken: 'signed.jwt.token', user: makeUser('USER') });
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-user-menu')).not.toBeNull();
    expect(element.querySelector('a[href="/login"]')).toBeNull();
    expect(element.querySelector('a[href="/register"]')).toBeNull();
  });
});

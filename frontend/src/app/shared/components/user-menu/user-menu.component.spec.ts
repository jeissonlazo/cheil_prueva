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
import { UserMenuComponent } from './user-menu.component';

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

describe('UserMenuComponent', () => {
  let store: AuthStore;
  let authServiceMock: { logout: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    sessionStorage.clear();
    authServiceMock = { logout: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [UserMenuComponent],
      providers: [provideRouter(testRoutes), { provide: AuthService, useValue: authServiceMock }],
    }).compileComponents();

    store = TestBed.inject(AuthStore);
  });

  afterEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  async function openMenu(role: UserRole) {
    store.setSession({ accessToken: 'signed.jwt.token', user: makeUser(role) });
    const fixture = TestBed.createComponent(UserMenuComponent);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      'button[aria-haspopup="menu"]',
    ) as HTMLButtonElement | null;
    expect(trigger).not.toBeNull();
    trigger!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    return fixture;
  }

  it('no renderiza nada sin usuario', () => {
    const fixture = TestBed.createComponent(UserMenuComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('muestra el nombre, correo, iniciales y rol del usuario', () => {
    store.setSession({ accessToken: 'signed.jwt.token', user: makeUser('USER') });
    const fixture = TestBed.createComponent(UserMenuComponent);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      'button[aria-haspopup="menu"]',
    ) as HTMLElement;
    expect(trigger.getAttribute('aria-label')).toBe('Opciones de usuario de Luis Usuario');
    expect(trigger.textContent).toContain('LU');
    expect(trigger.textContent).toContain('Luis Usuario');
    expect(trigger.textContent).toContain('user@nts.local');
  });

  it('abre el menú con opciones de usuario y sin opciones de administración', async () => {
    const fixture = await openMenu('USER');

    const menu = document.querySelector('.user-menu') as HTMLElement | null;
    expect(menu).not.toBeNull();
    expect(menu!.textContent).toContain('Usuario');
    expect(menu!.textContent).toContain('Inicio');
    expect(menu!.textContent).toContain('Hoteles');
    expect(menu!.textContent).toContain('Cerrar sesión');
    expect(menu!.textContent).not.toContain('Gestión de hoteles');
    expect(menu!.textContent).not.toContain('Panel de administración');
  });

  it('incluye las opciones de administración para un ADMIN', async () => {
    await openMenu('ADMIN');

    const menu = document.querySelector('.user-menu') as HTMLElement | null;
    expect(menu).not.toBeNull();
    expect(menu!.textContent).toContain('Administrador');
    expect(menu!.textContent).toContain('Panel de administración');
    expect(menu!.textContent).toContain('Gestión de hoteles');
    expect(menu!.querySelector('a[href="/admin/hotels"]')).not.toBeNull();
  });

  it('cierra la sesión al pulsar la opción correspondiente', async () => {
    await openMenu('USER');

    const logoutButton = document.querySelector(
      '.user-menu__item--destructive',
    ) as HTMLButtonElement | null;
    expect(logoutButton).not.toBeNull();
    logoutButton!.click();

    expect(authServiceMock.logout).toHaveBeenCalledTimes(1);
  });

  it('marca Hoteles como activo en el catálogo y sus subrutas', async () => {
    await TestBed.inject(Router).navigateByUrl('/hotels/abc');
    await openMenu('USER');

    const hotelsLink = document.querySelector('.user-menu a[href="/hotels"]') as HTMLElement | null;
    expect(hotelsLink?.classList.contains('user-menu__item--active')).toBe(true);
    expect(hotelsLink?.getAttribute('aria-current')).toBe('page');
  });

  it('marca la opción activa del menú según la URL actual', async () => {
    await TestBed.inject(Router).navigateByUrl('/admin/hotels/new');
    const fixture = await openMenu('ADMIN');

    const menu = document.querySelector('.user-menu') as HTMLElement | null;
    const homeLink = menu?.querySelector('a[href="/"]') as HTMLElement | null;
    const panelLink = menu?.querySelector('a[href="/admin"]') as HTMLElement | null;
    const hotelsLink = menu?.querySelector('a[href="/admin/hotels"]') as HTMLElement | null;

    expect(hotelsLink?.classList.contains('user-menu__item--active')).toBe(true);
    expect(hotelsLink?.getAttribute('aria-current')).toBe('page');
    expect(panelLink?.classList.contains('user-menu__item--active')).toBe(false);
    expect(panelLink?.hasAttribute('aria-current')).toBe(false);
    expect(homeLink?.classList.contains('user-menu__item--active')).toBe(false);

    await TestBed.inject(Router).navigateByUrl('/admin');
    fixture.detectChanges();

    expect(panelLink?.classList.contains('user-menu__item--active')).toBe(true);
    expect(panelLink?.getAttribute('aria-current')).toBe('page');
    expect(hotelsLink?.classList.contains('user-menu__item--active')).toBe(false);
  });
});

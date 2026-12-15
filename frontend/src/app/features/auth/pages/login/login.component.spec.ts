import { HttpErrorResponse } from '@angular/common/http';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../core/auth/auth.store';
import type { AuthResponse } from '../../../../core/auth/models/auth-response.model';
import type {
  AuthenticatedUser,
  UserRole,
} from '../../../../core/auth/models/authenticated-user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { LoginComponent } from './login.component';

function makeResponse(role: UserRole): AuthResponse {
  const user: AuthenticatedUser = {
    id: 'user-id',
    email: role === 'ADMIN' ? 'admin@nts.local' : 'user@nts.local',
    firstName: 'Test',
    lastName: 'User',
    role,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  return { accessToken: 'signed.jwt.token', tokenType: 'Bearer', expiresIn: '15m', user };
}

function fillForm(
  fixture: ComponentFixture<LoginComponent>,
  email: string,
  password: string,
): void {
  const emailInput = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
  const passwordInput = fixture.nativeElement.querySelector('#password') as HTMLInputElement;

  emailInput.value = email;
  emailInput.dispatchEvent(new Event('input'));
  passwordInput.value = password;
  passwordInput.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

function submitForm(fixture: ComponentFixture<LoginComponent>): void {
  const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
  form.dispatchEvent(new Event('submit'));
  fixture.detectChanges();
}

describe('LoginComponent', () => {
  let authServiceMock: { login: ReturnType<typeof vi.fn> };
  let storeMock: { user: ReturnType<typeof vi.fn> };
  let queryParamMap: { get: ReturnType<typeof vi.fn> };
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    authServiceMock = { login: vi.fn() };
    storeMock = { user: vi.fn(() => null) };
    queryParamMap = { get: vi.fn(() => null) };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
        { provide: AuthStore, useValue: storeMock },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap } } },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('crea el componente', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('no envía el formulario vacío y muestra los errores de validación', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    submitForm(fixture);

    expect(authServiceMock.login).not.toHaveBeenCalled();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('El correo electrónico es obligatorio.');
    expect(text).toContain('La contraseña es obligatoria.');
  });

  it('redirige a /admin cuando inicia sesión un ADMIN', () => {
    authServiceMock.login.mockReturnValue(of(makeResponse('ADMIN')));
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillForm(fixture, 'admin@nts.local', 'Password123!');
    submitForm(fixture);

    expect(authServiceMock.login).toHaveBeenCalledWith({
      email: 'admin@nts.local',
      password: 'Password123!',
    });
    expect(navigateSpy).toHaveBeenCalledWith('/admin', { replaceUrl: true });
  });

  it('redirige a / cuando inicia sesión un USER', () => {
    authServiceMock.login.mockReturnValue(of(makeResponse('USER')));
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillForm(fixture, 'user@nts.local', 'Password123!');
    submitForm(fixture);

    expect(navigateSpy).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('ignora un returnUrl hacia /admin si el usuario es USER', () => {
    queryParamMap.get.mockReturnValue('/admin');
    authServiceMock.login.mockReturnValue(of(makeResponse('USER')));
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillForm(fixture, 'user@nts.local', 'Password123!');
    submitForm(fixture);

    expect(navigateSpy).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('respeta el returnUrl permitido para un ADMIN', () => {
    queryParamMap.get.mockReturnValue('/admin/hoteles');
    authServiceMock.login.mockReturnValue(of(makeResponse('ADMIN')));
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillForm(fixture, 'admin@nts.local', 'Password123!');
    submitForm(fixture);

    expect(navigateSpy).toHaveBeenCalledWith('/admin/hoteles', { replaceUrl: true });
  });

  it('muestra un error cuando las credenciales son incorrectas', () => {
    authServiceMock.login.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            statusText: 'Unauthorized',
            error: { message: 'Credenciales inválidas' },
          }),
      ),
    );
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillForm(fixture, 'admin@nts.local', 'mala-contrasena');
    submitForm(fixture);

    expect(fixture.nativeElement.textContent as string).toContain(
      'Credenciales inválidas. Revisa tu correo electrónico y tu contraseña.',
    );
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('muestra el estado de carga y deshabilita el botón mientras se envía', () => {
    const pending = new Subject<AuthResponse>();
    authServiceMock.login.mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillForm(fixture, 'admin@nts.local', 'Password123!');
    submitForm(fixture);

    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('hlm-spinner')).not.toBeNull();

    pending.next(makeResponse('ADMIN'));
    pending.complete();
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith('/admin', { replaceUrl: true });
  });

  it('redirige si ya hay una sesión activa al abrir el login', () => {
    storeMock.user.mockReturnValue(makeResponse('ADMIN').user);

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith('/admin');
  });

  it('muestra el enlace para recuperar la contraseña', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector(
      'a[href="/forgot-password"]',
    ) as HTMLAnchorElement | null;
    expect(link?.textContent).toContain('¿Olvidaste tu contraseña?');
  });

  it('muestra el aviso de éxito después de restablecer la contraseña', () => {
    queryParamMap.get.mockImplementation((key: string) => (key === 'reset' ? 'success' : null));

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent as string).toContain('Contraseña actualizada');
    expect(fixture.nativeElement.textContent as string).toContain(
      'Inicia sesión con tu nueva contraseña.',
    );
  });
});

import { HttpErrorResponse } from '@angular/common/http';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../core/auth/auth.store';
import type { AuthResponse } from '../../../../core/auth/models/auth-response.model';
import type { AuthenticatedUser, UserRole } from '../../../../core/auth/models/authenticated-user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { RegisterComponent } from './register.component';

interface FormValues {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

const defaultValues: FormValues = {
  firstName: 'Nuevo',
  lastName: 'Usuario',
  email: 'nuevo@nts.local',
  password: 'Password123!',
  confirmPassword: 'Password123!',
};

const fieldSelectors: Array<[keyof FormValues, string]> = [
  ['firstName', '#firstName'],
  ['lastName', '#lastName'],
  ['email', '#email'],
  ['password', '#password'],
  ['confirmPassword', '#confirmPassword'],
];

function makeResponse(role: UserRole = 'USER'): AuthResponse {
  const user: AuthenticatedUser = {
    id: 'user-id',
    email: 'nuevo@nts.local',
    firstName: 'Nuevo',
    lastName: 'Usuario',
    role,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  return { accessToken: 'signed.jwt.token', tokenType: 'Bearer', expiresIn: '15m', user };
}

function fillForm(fixture: ComponentFixture<RegisterComponent>, overrides: Partial<FormValues> = {}): void {
  const values = { ...defaultValues, ...overrides };

  for (const [key, selector] of fieldSelectors) {
    const input = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
    input.value = values[key];
    input.dispatchEvent(new Event('input'));
  }

  fixture.detectChanges();
}

function submitForm(fixture: ComponentFixture<RegisterComponent>): void {
  const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
  form.dispatchEvent(new Event('submit'));
  fixture.detectChanges();
}

describe('RegisterComponent', () => {
  let authServiceMock: { register: ReturnType<typeof vi.fn> };
  let storeMock: { user: ReturnType<typeof vi.fn> };
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    authServiceMock = { register: vi.fn() };
    storeMock = { user: vi.fn(() => null) };

    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
        { provide: AuthStore, useValue: storeMock },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('crea el componente', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('no envía el formulario vacío y muestra los errores de validación', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    submitForm(fixture);

    expect(authServiceMock.register).not.toHaveBeenCalled();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('El nombre es obligatorio.');
    expect(text).toContain('El apellido es obligatorio.');
    expect(text).toContain('El correo electrónico es obligatorio.');
    expect(text).toContain('La contraseña es obligatoria.');
  });

  it('rechaza un correo inválido y una contraseña corta', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    fillForm(fixture, { email: 'correo-malo', password: 'corta', confirmPassword: 'corta' });
    submitForm(fixture);

    expect(authServiceMock.register).not.toHaveBeenCalled();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Ingresa un correo electrónico válido.');
    expect(text).toContain('La contraseña debe tener al menos 8 caracteres.');
  });

  it('muestra error cuando las contraseñas no coinciden', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    fillForm(fixture, { confirmPassword: 'OtraPassword123!' });
    submitForm(fixture);

    expect(authServiceMock.register).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent as string).toContain('Las contraseñas no coinciden.');
  });

  it('registra un USER, normaliza los datos y redirige a /', () => {
    authServiceMock.register.mockReturnValue(of(makeResponse('USER')));
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    fillForm(fixture, {
      firstName: '  Nuevo ',
      lastName: ' Usuario ',
      email: 'nuevo@nts.local',
    });
    submitForm(fixture);

    expect(authServiceMock.register).toHaveBeenCalledWith({
      email: 'nuevo@nts.local',
      password: 'Password123!',
      firstName: 'Nuevo',
      lastName: 'Usuario',
    });
    expect(navigateSpy).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('muestra el error de correo ya registrado (409)', () => {
    authServiceMock.register.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            statusText: 'Conflict',
            error: { message: 'El correo electrónico ya está registrado' },
          }),
      ),
    );
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    fillForm(fixture);
    submitForm(fixture);

    const alert = fixture.nativeElement.querySelector('[data-slot="alert"]') as HTMLElement | null;
    expect(alert?.textContent).toContain('El correo electrónico ya está registrado');
    expect(fixture.nativeElement.textContent as string).toContain(
      'Este correo electrónico ya está registrado.',
    );
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('muestra el estado de carga y deshabilita el botón mientras se envía', () => {
    const pending = new Subject<AuthResponse>();
    authServiceMock.register.mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    fillForm(fixture);
    submitForm(fixture);

    const button = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('hlm-spinner')).not.toBeNull();

    pending.next(makeResponse());
    pending.complete();
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('redirige si ya hay una sesión activa al abrir el registro', () => {
    storeMock.user.mockReturnValue(makeResponse('ADMIN').user);

    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith('/admin');
  });
});

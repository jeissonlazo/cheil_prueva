import { HttpErrorResponse } from '@angular/common/http';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PasswordResetStore } from '../../../../core/auth/password-reset.store';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { ResetPasswordComponent } from './reset-password.component';

function setInput(
  fixture: ComponentFixture<ResetPasswordComponent>,
  selector: string,
  value: string,
): void {
  const input = fixture.nativeElement.querySelector(selector) as HTMLInputElement | null;
  expect(input).not.toBeNull();
  input!.value = value;
  input!.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

function submitForm(fixture: ComponentFixture<ResetPasswordComponent>): void {
  const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
  form.dispatchEvent(new Event('submit'));
  fixture.detectChanges();
}

describe('ResetPasswordComponent', () => {
  let authServiceMock: { resetPassword: ReturnType<typeof vi.fn> };
  let store: PasswordResetStore;
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    authServiceMock = { resetPassword: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }],
    }).compileComponents();

    store = TestBed.inject(PasswordResetStore);
    router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    store.clear();
    TestBed.resetTestingModule();
  });

  function setVerifiedState(): void {
    store.setEmail('user@nts.local');
    store.setVerifiedCode('12345');
  }

  function fillForm(fixture: ComponentFixture<ResetPasswordComponent>): void {
    setInput(fixture, '#newPassword', 'NuevaClave123!');
    setInput(fixture, '#confirmPassword', 'NuevaClave123!');
  }

  it('redirige a recuperar contraseña si no hay un código verificado', () => {
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(['/forgot-password'], { replaceUrl: true });
  });

  it('redirige a recuperar contraseña si solo hay email pero no código verificado', () => {
    store.setEmail('user@nts.local');

    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(['/forgot-password'], { replaceUrl: true });
  });

  it('muestra el correo cuando existe un código verificado', () => {
    setVerifiedState();

    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent as string).toContain('user@nts.local');
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('no envía el formulario vacío y muestra los errores de validación', () => {
    setVerifiedState();
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    submitForm(fixture);

    expect(authServiceMock.resetPassword).not.toHaveBeenCalled();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('La contraseña es obligatoria.');
    expect(text).toContain('Confirma tu contraseña.');
  });

  it('valida la longitud y la confirmación de la contraseña', () => {
    setVerifiedState();
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    setInput(fixture, '#newPassword', 'corta');
    setInput(fixture, '#confirmPassword', 'corta');
    submitForm(fixture);

    expect(authServiceMock.resetPassword).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent as string).toContain(
      'La contraseña debe tener al menos 8 caracteres.',
    );

    setInput(fixture, '#newPassword', 'NuevaClave123!');
    setInput(fixture, '#confirmPassword', 'OtraClave123!');
    submitForm(fixture);

    expect(authServiceMock.resetPassword).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent as string).toContain('Las contraseñas no coinciden.');
  });

  it('cambia la contraseña, limpia el estado y redirige al login con aviso', () => {
    setVerifiedState();
    authServiceMock.resetPassword.mockReturnValue(
      of({ message: 'Contraseña actualizada correctamente' }),
    );
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    fillForm(fixture);
    submitForm(fixture);

    expect(authServiceMock.resetPassword).toHaveBeenCalledWith({
      email: 'user@nts.local',
      code: '12345',
      newPassword: 'NuevaClave123!',
    });
    expect(store.email()).toBeNull();
    expect(store.verifiedCode()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: { reset: 'success' },
      replaceUrl: true,
    });
  });

  it('muestra el error cuando el código es inválido o expiró', () => {
    setVerifiedState();
    authServiceMock.resetPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            statusText: 'Bad Request',
            error: { message: 'El código de recuperación es inválido o ha expirado' },
          }),
      ),
    );
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    fillForm(fixture);
    submitForm(fixture);

    expect(fixture.nativeElement.textContent as string).toContain(
      'El código de recuperación es inválido o ha expirado',
    );
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(store.verifiedCode()).toBe('12345');
  });

  it('muestra el estado de carga y deshabilita el botón mientras se envía', () => {
    setVerifiedState();
    const pending = new Subject<{ message: string }>();
    authServiceMock.resetPassword.mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    fillForm(fixture);
    submitForm(fixture);

    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('hlm-spinner')).not.toBeNull();

    pending.next({ message: 'ok' });
    pending.complete();
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: { reset: 'success' },
      replaceUrl: true,
    });
  });
});

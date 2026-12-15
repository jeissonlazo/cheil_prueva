import { HttpErrorResponse } from '@angular/common/http';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PasswordResetStore } from '../../../../core/auth/password-reset.store';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { ForgotPasswordComponent } from './forgot-password.component';

function setInput(
  fixture: ComponentFixture<ForgotPasswordComponent>,
  selector: string,
  value: string,
): void {
  const input = fixture.nativeElement.querySelector(selector) as HTMLInputElement | null;
  expect(input).not.toBeNull();
  input!.value = value;
  input!.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

function submitForm(fixture: ComponentFixture<ForgotPasswordComponent>): void {
  const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
  form.dispatchEvent(new Event('submit'));
  fixture.detectChanges();
}

function findButton(
  fixture: ComponentFixture<ForgotPasswordComponent>,
  text: string,
): HTMLButtonElement | undefined {
  const buttons = Array.from(
    fixture.nativeElement.querySelectorAll('button'),
  ) as HTMLButtonElement[];
  return buttons.find((button) => button.textContent?.includes(text));
}

describe('ForgotPasswordComponent', () => {
  let authServiceMock: {
    forgotPassword: ReturnType<typeof vi.fn>;
    verifyResetCode: ReturnType<typeof vi.fn>;
  };
  let store: PasswordResetStore;
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    authServiceMock = { forgotPassword: vi.fn(), verifyResetCode: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ForgotPasswordComponent],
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

  function goToCodeStep(
    fixture: ComponentFixture<ForgotPasswordComponent>,
    email = 'user@nts.local',
  ): void {
    authServiceMock.forgotPassword.mockReturnValue(
      of({ message: 'Si el correo está registrado, recibirás un código de recuperación.' }),
    );
    setInput(fixture, '#email', email);
    submitForm(fixture);
  }

  it('crea el componente', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('no envía el formulario vacío y muestra los errores de validación', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();

    submitForm(fixture);

    expect(authServiceMock.forgotPassword).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent as string).toContain(
      'El correo electrónico es obligatorio.',
    );
  });

  it('envía el código, normaliza el correo y avanza al paso del código', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();

    goToCodeStep(fixture, '  USER@NTS.local ');

    expect(authServiceMock.forgotPassword).toHaveBeenCalledWith({ email: 'user@nts.local' });
    expect(store.email()).toBe('user@nts.local');
    expect(fixture.nativeElement.querySelector('#code')).not.toBeNull();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('user@nts.local');
    expect(text).toContain('Revisa tu correo');
  });

  it('muestra el estado de carga y deshabilita el botón mientras se envía', () => {
    const pending = new Subject<{ message: string }>();
    authServiceMock.forgotPassword.mockReturnValue(pending.asObservable());
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();

    setInput(fixture, '#email', 'user@nts.local');
    submitForm(fixture);

    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('hlm-spinner')).not.toBeNull();

    pending.next({ message: 'ok' });
    pending.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#code')).not.toBeNull();
  });

  it('muestra el error cuando no se puede enviar el código', () => {
    authServiceMock.forgotPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            statusText: 'Internal Server Error',
            error: { message: 'No se pudo enviar el código' },
          }),
      ),
    );
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();

    setInput(fixture, '#email', 'user@nts.local');
    submitForm(fixture);

    expect(fixture.nativeElement.textContent as string).toContain('No se pudo enviar el código');
    expect(store.email()).toBeNull();
  });

  it('valida que el código tenga 5 dígitos', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    goToCodeStep(fixture);

    setInput(fixture, '#code', '12');
    submitForm(fixture);

    expect(authServiceMock.verifyResetCode).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent as string).toContain(
      'El código debe tener 5 dígitos.',
    );
  });

  it('solo admite dígitos en el código', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    goToCodeStep(fixture);
    authServiceMock.verifyResetCode.mockReturnValue(of({ valid: true }));

    setInput(fixture, '#code', '12a-3456');
    submitForm(fixture);

    expect(authServiceMock.verifyResetCode).toHaveBeenCalledWith({
      email: 'user@nts.local',
      code: '12345',
    });
  });

  it('verifica el código, lo guarda y navega a la pantalla de nueva contraseña', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    goToCodeStep(fixture);
    authServiceMock.verifyResetCode.mockReturnValue(of({ valid: true }));

    setInput(fixture, '#code', '12345');
    submitForm(fixture);

    expect(authServiceMock.verifyResetCode).toHaveBeenCalledWith({
      email: 'user@nts.local',
      code: '12345',
    });
    expect(store.verifiedCode()).toBe('12345');
    expect(navigateSpy).toHaveBeenCalledWith(['/reset-password'], { replaceUrl: true });
  });

  it('muestra el error cuando el código es inválido', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    goToCodeStep(fixture);
    authServiceMock.verifyResetCode.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            statusText: 'Bad Request',
            error: { message: 'El código de recuperación es inválido o ha expirado' },
          }),
      ),
    );

    setInput(fixture, '#code', '00000');
    submitForm(fixture);

    expect(fixture.nativeElement.textContent as string).toContain(
      'El código de recuperación es inválido o ha expirado',
    );
    expect(store.verifiedCode()).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('bloquea el reenvío durante el tiempo de espera y lo habilita al terminar', () => {
    vi.useFakeTimers();
    try {
      const fixture = TestBed.createComponent(ForgotPasswordComponent);
      fixture.detectChanges();
      goToCodeStep(fixture);

      const disabledButton = findButton(fixture, 'Reenviar código');
      expect(disabledButton?.disabled).toBe(true);
      expect(disabledButton?.textContent).toContain('(60s)');

      vi.advanceTimersByTime(60_000);
      fixture.detectChanges();

      const enabledButton = findButton(fixture, 'Reenviar código');
      expect(enabledButton?.disabled).toBe(false);
      expect(enabledButton?.textContent).not.toContain('s)');
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reenvía el código y vuelve a iniciar el tiempo de espera', () => {
    vi.useFakeTimers();
    try {
      const fixture = TestBed.createComponent(ForgotPasswordComponent);
      fixture.detectChanges();
      goToCodeStep(fixture);

      vi.advanceTimersByTime(60_000);
      fixture.detectChanges();

      const resendButton = findButton(fixture, 'Reenviar código');
      resendButton?.click();
      fixture.detectChanges();

      expect(authServiceMock.forgotPassword).toHaveBeenCalledTimes(2);
      expect(authServiceMock.forgotPassword).toHaveBeenLastCalledWith({
        email: 'user@nts.local',
      });
      expect(fixture.nativeElement.textContent as string).toContain(
        'recibirás un nuevo código de 5 dígitos',
      );
      expect(findButton(fixture, 'Reenviar código')?.disabled).toBe(true);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('vuelve al paso de correo al cambiar de correo', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    goToCodeStep(fixture);

    findButton(fixture, 'Cambiar correo')?.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#email')).not.toBeNull();
    expect(store.email()).toBeNull();
  });
});

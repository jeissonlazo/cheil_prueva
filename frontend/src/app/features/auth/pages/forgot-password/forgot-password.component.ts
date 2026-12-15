import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { finalize } from 'rxjs';
import { PasswordResetStore } from '../../../../core/auth/password-reset.store';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';

const RESEND_COOLDOWN_SECONDS = 60;

type RecoveryStep = 'email' | 'code';

@Component({
  selector: 'app-forgot-password',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    HlmAlertImports,
    HlmBadgeImports,
    HlmButtonImports,
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
  ],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly passwordResetStore = inject(PasswordResetStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly emailForm = this.fb.group({
    email: [
      this.passwordResetStore.email() ?? '',
      [Validators.required, Validators.email, Validators.maxLength(180)],
    ],
  });

  protected readonly codeForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{5}$/)]],
  });

  protected readonly step = signal<RecoveryStep>('email');
  protected readonly email = signal<string | null>(this.passwordResetStore.email());
  protected readonly isSubmitting = signal(false);
  protected readonly isResending = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly infoMessage = signal<string | null>(null);
  protected readonly cooldownSeconds = signal(0);

  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearCooldownTimer());

    // El campo de código solo admite dígitos y como máximo 5.
    this.codeForm.controls.code.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        const digits = value.replace(/\D/g, '').slice(0, 5);
        if (digits !== value) {
          this.codeForm.controls.code.setValue(digits, { emitEvent: false });
        }
      });
  }

  protected onRequestCode(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.errorMessage.set(null);
    this.infoMessage.set(null);

    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }

    const email = this.emailForm.controls.email.value.trim().toLowerCase();
    this.isSubmitting.set(true);

    this.authService
      .forgotPassword({ email })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.email.set(email);
          this.passwordResetStore.setEmail(email);
          this.codeForm.reset();
          this.step.set('code');
          this.infoMessage.set(
            'Si el correo está registrado, recibirás un código de 5 dígitos en tu bandeja de entrada.',
          );
          this.startCooldown();
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo enviar el código. Inténtalo de nuevo.'),
          );
        },
      });
  }

  protected onVerifyCode(): void {
    if (this.isSubmitting() || this.isResending()) {
      return;
    }

    this.errorMessage.set(null);

    if (this.codeForm.invalid) {
      this.codeForm.markAllAsTouched();
      return;
    }

    const email = this.email();
    if (!email) {
      this.step.set('email');
      return;
    }

    const code = this.codeForm.controls.code.value;
    this.isSubmitting.set(true);

    this.authService
      .verifyResetCode({ email, code })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.passwordResetStore.setVerifiedCode(code);
          this.clearCooldownTimer();
          void this.router.navigate(['/reset-password'], { replaceUrl: true });
        },
        error: (error: unknown) => {
          this.errorMessage.set(getApiErrorMessage(error, 'El código es inválido o ha expirado.'));
        },
      });
  }

  protected onResendCode(): void {
    const email = this.email();
    if (!email || this.isResending() || this.cooldownSeconds() > 0) {
      return;
    }

    this.errorMessage.set(null);
    this.isResending.set(true);

    this.authService
      .forgotPassword({ email })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isResending.set(false)),
      )
      .subscribe({
        next: () => {
          this.codeForm.reset();
          this.infoMessage.set(
            'Si el correo está registrado, recibirás un nuevo código de 5 dígitos.',
          );
          this.startCooldown();
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo reenviar el código. Inténtalo de nuevo.'),
          );
        },
      });
  }

  protected onChangeEmail(): void {
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    this.codeForm.reset();
    this.email.set(null);
    this.passwordResetStore.clear();
    this.clearCooldownTimer();
    this.step.set('email');
  }

  private startCooldown(): void {
    this.clearCooldownTimer();
    this.cooldownSeconds.set(RESEND_COOLDOWN_SECONDS);
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldownSeconds() - 1;
      if (next <= 0) {
        this.cooldownSeconds.set(0);
        this.clearCooldownTimer();
      } else {
        this.cooldownSeconds.set(next);
      }
    }, 1000);
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }
}

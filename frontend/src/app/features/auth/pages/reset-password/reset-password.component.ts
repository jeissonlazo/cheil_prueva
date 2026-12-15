import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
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
import { matchesControlValidator } from '../../../../shared/validators/form-validators';

@Component({
  selector: 'app-reset-password',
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
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly passwordResetStore = inject(PasswordResetStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly form = this.fb.group({
    newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    confirmPassword: ['', [Validators.required, matchesControlValidator('newPassword')]],
  });

  protected readonly email = signal<string | null>(null);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    // Reevalúa la confirmación cuando cambia la contraseña.
    this.form.controls.newPassword.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const confirmPassword = this.form.controls.confirmPassword;
        if (confirmPassword.value.length > 0) {
          confirmPassword.updateValueAndValidity({ emitEvent: false });
        }
      });
  }

  ngOnInit(): void {
    const email = this.passwordResetStore.email();
    const code = this.passwordResetStore.verifiedCode();

    // Sin un código verificado no se puede cambiar la contraseña.
    if (!email || !code) {
      void this.router.navigate(['/forgot-password'], { replaceUrl: true });
      return;
    }

    this.email.set(email);
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.errorMessage.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const email = this.passwordResetStore.email();
    const code = this.passwordResetStore.verifiedCode();
    if (!email || !code) {
      void this.router.navigate(['/forgot-password'], { replaceUrl: true });
      return;
    }

    const { newPassword } = this.form.getRawValue();
    this.isSubmitting.set(true);

    this.authService
      .resetPassword({ email, code, newPassword })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.passwordResetStore.clear();
          void this.router.navigate(['/login'], {
            queryParams: { reset: 'success' },
            replaceUrl: true,
          });
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo cambiar la contraseña. Inténtalo de nuevo.'),
          );
        },
      });
  }

  protected onRequestNewCode(): void {
    this.passwordResetStore.clear();
  }
}

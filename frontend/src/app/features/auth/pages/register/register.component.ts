import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { finalize } from 'rxjs';
import { AuthStore } from '../../../../core/auth/auth.store';
import type { UserRole } from '../../../../core/auth/models/authenticated-user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';

/** Considera vacío un valor que solo contiene espacios. */
const notBlankValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { required: true };
};

/** Verifica que confirmPassword coincida con password. */
const confirmPasswordValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  if (typeof value !== 'string' || value.length === 0) {
    return null;
  }

  const password: unknown = control.parent?.get('password')?.value;
  return password === value ? null : { passwordMismatch: true };
};

@Component({
  selector: 'app-register',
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
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly form = this.fb.group({
    firstName: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(180)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    confirmPassword: ['', [Validators.required, confirmPasswordValidator]],
  });

  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    // Reevalúa la confirmación cuando cambia la contraseña.
    this.form.controls.password.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const confirmPassword = this.form.controls.confirmPassword;
        if (confirmPassword.value.length > 0) {
          confirmPassword.updateValueAndValidity({ emitEvent: false });
        }
      });
  }

  ngOnInit(): void {
    const user = this.authStore.user();
    if (user) {
      void this.router.navigateByUrl(this.homeForRole(user.role));
    }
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

    const { firstName, lastName, email, password } = this.form.getRawValue();
    this.isSubmitting.set(true);

    this.authService
      .register({
        email: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (response) => {
          void this.router.navigateByUrl(this.homeForRole(response.user.role), {
            replaceUrl: true,
          });
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 409) {
            const emailControl = this.form.controls.email;
            emailControl.setErrors({ ...(emailControl.errors ?? {}), emailTaken: true });
            emailControl.markAsTouched();
          }
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo crear la cuenta. Inténtalo de nuevo.'),
          );
        },
      });
  }

  private homeForRole(role: UserRole): string {
    return role === 'ADMIN' ? '/admin' : '/';
  }
}

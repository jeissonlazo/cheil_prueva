import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, type Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthStore } from '../auth.store';
import type { AuthResponse } from '../models/auth-response.model';
import type { AuthenticatedUser } from '../models/authenticated-user.model';
import type { ForgotPasswordRequest } from '../models/forgot-password-request.model';
import type { LoginRequest } from '../models/login-request.model';
import type { MessageResponse } from '../models/message-response.model';
import type { RegisterRequest } from '../models/register-request.model';
import type { ResetPasswordRequest } from '../models/reset-password-request.model';
import type { VerifyResetCodeRequest } from '../models/verify-reset-code-request.model';
import type { VerifyResetCodeResponse } from '../models/verify-reset-code-response.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly authUrl = `${environment.apiUrl}/auth`;

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authUrl}/login`, credentials).pipe(
      tap((response) => {
        this.store.setSession({
          accessToken: response.accessToken,
          user: response.user,
        });
      }),
    );
  }

  /**
   * Registro público (siempre crea rol USER). El backend responde con la misma
   * sesión que el login, así que el usuario queda autenticado al crear la cuenta.
   */
  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authUrl}/register`, payload).pipe(
      tap((response) => {
        this.store.setSession({
          accessToken: response.accessToken,
          user: response.user,
        });
      }),
    );
  }

  /** Solicita el envío de un código de recuperación. La respuesta es genérica. */
  forgotPassword(payload: ForgotPasswordRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.authUrl}/forgot-password`, payload);
  }

  /** Valida el código de 5 dígitos sin consumirlo. */
  verifyResetCode(payload: VerifyResetCodeRequest): Observable<VerifyResetCodeResponse> {
    return this.http.post<VerifyResetCodeResponse>(`${this.authUrl}/verify-reset-code`, payload);
  }

  /** Cambia la contraseña usando el código de recuperación. */
  resetPassword(payload: ResetPasswordRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.authUrl}/reset-password`, payload);
  }

  getCurrentUser(): Observable<AuthenticatedUser> {
    return this.http.get<AuthenticatedUser>(`${this.authUrl}/me`);
  }

  /**
   * Valida con el backend la sesión guardada (al recargar la aplicación).
   * Se ejecuta como app initializer antes de mostrar cualquier ruta.
   */
  async restoreSession(): Promise<void> {
    if (!this.store.isAuthenticated()) {
      return;
    }

    if (this.store.isTokenExpired()) {
      this.store.clear();
      return;
    }

    try {
      const user = await firstValueFrom(this.getCurrentUser());
      this.store.updateUser(user);
    } catch {
      this.store.clear();
    }
  }

  /**
   * Limpia la sesión local de inmediato y notifica al backend (best-effort).
   * El JWT es sin estado: el backend no lo revoca.
   */
  logout(): void {
    const token = this.store.accessToken();
    this.store.clear();

    if (token) {
      this.http
        .post<void>(`${this.authUrl}/logout`, null, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .subscribe({ error: () => undefined });
    }

    void this.router.navigate(['/login']);
  }
}

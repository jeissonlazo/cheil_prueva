import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, firstValueFrom, type Observable, shareReplay, tap } from 'rxjs';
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

  /** Petición de refresh en curso, compartida por llamadas concurrentes. */
  private refreshRequest$: Observable<AuthResponse> | null = null;

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.authUrl}/login`, credentials, { withCredentials: true })
      .pipe(tap((response) => this.saveSession(response)));
  }

  /**
   * Registro público (siempre crea rol USER). El backend responde con la misma
   * sesión que el login, así que el usuario queda autenticado al crear la cuenta.
   */
  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.authUrl}/register`, payload, { withCredentials: true })
      .pipe(tap((response) => this.saveSession(response)));
  }

  /**
   * Renueva el access token con la cookie HttpOnly de refresh.
   * El backend rota el refresh token en cada llamada.
   */
  refresh(): Observable<AuthResponse> {
    if (!this.refreshRequest$) {
      this.refreshRequest$ = this.http
        .post<AuthResponse>(`${this.authUrl}/refresh`, null, { withCredentials: true })
        .pipe(
          tap((response) => this.saveSession(response)),
          finalize(() => {
            this.refreshRequest$ = null;
          }),
          shareReplay(1),
        );
    }

    return this.refreshRequest$;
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
   * Restaura la sesión al arrancar la aplicación:
   * - con access token vigente, revalida el usuario con `/auth/me`;
   * - si no hay token o expiró, intenta renovarlo con la cookie de refresh.
   */
  async restoreSession(): Promise<void> {
    if (this.store.isAuthenticated() && !this.store.isTokenExpired()) {
      try {
        const user = await firstValueFrom(this.getCurrentUser());
        this.store.updateUser(user);
      } catch {
        this.store.clear();
      }
      return;
    }

    this.store.clear();

    try {
      await firstValueFrom(this.refresh());
    } catch {
      this.store.clear();
    }
  }

  /**
   * Limpia la sesión local de inmediato y pide al backend que revoque el refresh
   * token y borre la cookie (best-effort). El access token es sin estado.
   */
  logout(): void {
    this.store.clear();

    this.http
      .post<void>(`${this.authUrl}/logout`, null, { withCredentials: true })
      .subscribe({ error: () => undefined });

    void this.router.navigate(['/login']);
  }

  private saveSession(response: AuthResponse): void {
    this.store.setSession({
      accessToken: response.accessToken,
      user: response.user,
    });
  }
}

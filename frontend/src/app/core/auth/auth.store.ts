import { computed, Injectable, signal } from '@angular/core';
import type { AuthenticatedUser, UserRole } from './models/authenticated-user.model';

const STORAGE_KEY = 'nts.auth.session';

export interface AuthSession {
  accessToken: string;
  user: AuthenticatedUser;
}

interface JwtPayload {
  sub?: string;
  role?: UserRole;
  exp?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAuthenticatedUser(value: unknown): value is AuthenticatedUser {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value['id'] === 'string' &&
    typeof value['email'] === 'string' &&
    typeof value['firstName'] === 'string' &&
    typeof value['lastName'] === 'string' &&
    (value['role'] === 'ADMIN' || value['role'] === 'USER') &&
    typeof value['isActive'] === 'boolean' &&
    typeof value['createdAt'] === 'string' &&
    typeof value['updatedAt'] === 'string'
  );
}

/**
 * Estado de sesión y persistencia temporal.
 *
 * Estrategia temporal: `sessionStorage` (se borra al cerrar la pestaña).
 * RIESGO: es accesible desde JavaScript, por lo que un XSS podría robar el token.
 * Para producción se recomienda que el backend entregue el token en una cookie
 * HttpOnly + Secure + SameSite y añada protección CSRF. Ver `frontend/README.md`.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly _user = signal<AuthenticatedUser | null>(null);
  private readonly _accessToken = signal<string | null>(null);

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();

  readonly isAuthenticated = computed(
    () => this._user() !== null && this._accessToken() !== null,
  );
  readonly isAdmin = computed(() => this._user()?.role === 'ADMIN');
  readonly role = computed<UserRole | null>(() => this._user()?.role ?? null);

  constructor() {
    this.restoreFromStorage();
  }

  setSession(session: AuthSession): void {
    this._accessToken.set(session.accessToken);
    this._user.set(session.user);
    this.persist();
  }

  updateUser(user: AuthenticatedUser): void {
    this._user.set(user);
    if (this._accessToken()) {
      this.persist();
    }
  }

  clear(): void {
    this._accessToken.set(null);
    this._user.set(null);
    this.removeFromStorage();
  }

  /** Comprueba localmente el `exp` del JWT (sin verificar la firma). */
  isTokenExpired(): boolean {
    const token = this._accessToken();
    if (!token) {
      return true;
    }

    const payload = this.decodeJwtPayload(token);
    if (!payload || typeof payload.exp !== 'number') {
      return true;
    }

    return Date.now() >= payload.exp * 1000;
  }

  private persist(): void {
    const accessToken = this._accessToken();
    const user = this._user();
    if (!accessToken || !user) {
      return;
    }

    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ accessToken, user }));
    } catch {
      // Si el almacenamiento no está disponible, la sesión sigue en memoria.
    }
  }

  private removeFromStorage(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sin almacenamiento disponible no hay nada que limpiar.
    }
  }

  private restoreFromStorage(): void {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }

      const parsed: unknown = JSON.parse(raw);
      if (
        !isRecord(parsed) ||
        typeof parsed['accessToken'] !== 'string' ||
        !isAuthenticatedUser(parsed['user'])
      ) {
        this.removeFromStorage();
        return;
      }

      this._accessToken.set(parsed['accessToken']);
      this._user.set(parsed['user']);
    } catch {
      this.removeFromStorage();
    }
  }

  private decodeJwtPayload(token: string): JwtPayload | null {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const json = atob(padded);
      const payload: unknown = JSON.parse(json);
      return isRecord(payload) ? (payload as JwtPayload) : null;
    } catch {
      return null;
    }
  }
}

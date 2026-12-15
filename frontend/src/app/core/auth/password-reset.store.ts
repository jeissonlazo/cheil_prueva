import { Injectable, signal } from '@angular/core';

/**
 * Estado en memoria del flujo de recuperación de contraseña.
 * El código verificado no se guarda en la URL ni en almacenamiento persistente.
 */
@Injectable({ providedIn: 'root' })
export class PasswordResetStore {
  private readonly _email = signal<string | null>(null);
  private readonly _verifiedCode = signal<string | null>(null);

  readonly email = this._email.asReadonly();
  readonly verifiedCode = this._verifiedCode.asReadonly();

  setEmail(email: string): void {
    this._email.set(email);
    this._verifiedCode.set(null);
  }

  setVerifiedCode(code: string): void {
    this._verifiedCode.set(code);
  }

  clear(): void {
    this._email.set(null);
    this._verifiedCode.set(null);
  }
}

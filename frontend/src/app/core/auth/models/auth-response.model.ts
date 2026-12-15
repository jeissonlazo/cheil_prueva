import type { AuthenticatedUser } from './authenticated-user.model';

/** Respuesta de `POST /api/v1/auth/login` (contrato real de NestJS). */
export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  /** Duración del token en formato proveniente de NestJS, p. ej. "15m". */
  expiresIn: string;
  user: AuthenticatedUser;
}

import type { UserRole } from '../../generated/prisma/enums.js';
import type { PublicUser } from '../users/users.types.js';

/** Claims del access token JWT. */
export interface JwtPayload {
  sub: string;
  role: UserRole;
}

/** Respuesta de autenticación (login y registro). */
export interface AuthResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: PublicUser;
}

/** Sesión emitida internamente: el refresh token viaja solo en la cookie HttpOnly. */
export interface AuthIssued {
  auth: AuthResult;
  refreshToken: string;
}

/** Respuesta genérica de la solicitud de recuperación de contraseña. */
export interface MessageResult {
  message: string;
}

/** Resultado de validar el código de recuperación. */
export interface VerifyResetCodeResult {
  valid: true;
}

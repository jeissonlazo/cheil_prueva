import type { UserRole } from '../../generated/prisma/enums.js';
import type { PublicUser } from '../users/users.types.js';

/** Claims del access token JWT. */
export interface JwtPayload {
  sub: string;
  role: UserRole;
}

/** Respuesta del login. */
export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: PublicUser;
}

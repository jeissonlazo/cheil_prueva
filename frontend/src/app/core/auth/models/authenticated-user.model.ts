export type UserRole = 'ADMIN' | 'USER';

/**
 * Usuario autenticado tal como lo devuelve NestJS (`/auth/me` y `user` del login).
 * Incluye createdAt/updatedAt serializados como ISO 8601 por el backend.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

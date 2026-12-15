import type { UserRole } from '../../generated/prisma/enums.js';

/** Usuario expuesto por la API (nunca incluye passwordHash). */
export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

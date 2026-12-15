import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../../generated/prisma/enums.js';

export const ROLES_KEY = 'roles';

/** Restringe una ruta o controlador a los roles indicados. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

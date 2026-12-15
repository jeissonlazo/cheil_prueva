import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { PublicUser } from '../../users/users.types.js';

/** Inyecta el usuario autenticado (colocado en `request.user` por la JwtStrategy). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): PublicUser => {
    const request = context.switchToHttp().getRequest<{ user: PublicUser }>();
    return request.user;
  },
);

import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { lastValueFrom, Observable } from 'rxjs';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

/**
 * Guard global de autenticación JWT.
 * - Rutas no públicas: exigen un JWT válido.
 * - Rutas @Public() sin header Authorization: acceso anónimo.
 * - Rutas @Public() con header Authorization: se valida el token y se adjunta
 *   `request.user` (autenticación opcional; un token inválido responde 401).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      const request = context
        .switchToHttp()
        .getRequest<{ headers?: Record<string, string | string[] | undefined> }>();
      const authorization = request.headers?.['authorization'];
      const hasAuthorizationHeader = Array.isArray(authorization)
        ? authorization.length > 0
        : typeof authorization === 'string' && authorization.trim().length > 0;

      if (!hasAuthorizationHeader) {
        return true;
      }
    }

    const result = super.canActivate(context) as
      | boolean
      | Promise<boolean>
      | Observable<boolean>;

    if (result instanceof Observable) {
      return lastValueFrom(result);
    }

    return result;
  }
}

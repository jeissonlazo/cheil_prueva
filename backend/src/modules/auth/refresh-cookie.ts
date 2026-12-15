import type { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { getRefreshTokenTtlMs } from './refresh-token.service.js';

export const REFRESH_TOKEN_COOKIE = 'nts_refresh_token';
const REFRESH_COOKIE_PATH = '/api/v1/auth';

type SameSite = 'lax' | 'strict' | 'none';

function getSameSite(configService: ConfigService): SameSite {
  const raw = configService
    .get<string>('REFRESH_COOKIE_SAMESITE', 'lax')
    ?.trim()
    .toLowerCase();

  if (raw === 'strict' || raw === 'none') {
    return raw;
  }
  return 'lax';
}

function isSecure(configService: ConfigService, sameSite: SameSite): boolean {
  return (
    sameSite === 'none' ||
    configService.get<string>('NODE_ENV') === 'production'
  );
}

export function buildRefreshCookieOptions(
  configService: ConfigService,
): CookieOptions {
  const sameSite = getSameSite(configService);
  return {
    httpOnly: true,
    secure: isSecure(configService, sameSite),
    sameSite,
    path: REFRESH_COOKIE_PATH,
    maxAge: getRefreshTokenTtlMs(configService),
  };
}

export function setRefreshCookie(
  res: Response,
  token: string,
  configService: ConfigService,
): void {
  res.cookie(
    REFRESH_TOKEN_COOKIE,
    token,
    buildRefreshCookieOptions(configService),
  );
}

export function clearRefreshCookie(
  res: Response,
  configService: ConfigService,
): void {
  const { maxAge: _maxAge, ...options } =
    buildRefreshCookieOptions(configService);
  res.clearCookie(REFRESH_TOKEN_COOKIE, options);
}

/** Lee la cookie de refresh del header `Cookie` sin dependencias adicionales. */
export function readRefreshCookie(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) {
    return undefined;
  }

  for (const part of header.split(';')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }

    const name = part.slice(0, separatorIndex).trim();
    if (name !== REFRESH_TOKEN_COOKIE) {
      continue;
    }

    const value = part.slice(separatorIndex + 1).trim();
    if (!value) {
      return undefined;
    }

    try {
      return decodeURIComponent(value);
    } catch {
      return undefined;
    }
  }

  return undefined;
}

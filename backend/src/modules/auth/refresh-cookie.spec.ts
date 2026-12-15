import type { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REFRESH_TOKEN_COOKIE,
  buildRefreshCookieOptions,
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from './refresh-cookie.js';

describe('refresh-cookie', () => {
  let configValues: Record<string, string | undefined>;
  let configService: ConfigService;

  beforeEach(() => {
    configValues = {
      NODE_ENV: 'development',
      REFRESH_TOKEN_TTL_DAYS: '30',
      REFRESH_COOKIE_SAMESITE: 'lax',
    };
    const mock = {
      get: (key: string, defaultValue?: string) =>
        configValues[key] ?? defaultValue,
    };
    configService = mock as unknown as ConfigService;
  });

  function requestWithCookie(cookie?: string): Request {
    return { headers: cookie ? { cookie } : {} } as unknown as Request;
  }

  it('lee la cookie de refresh entre varias cookies', () => {
    expect(
      readRefreshCookie(
        requestWithCookie(`otra=1; ${REFRESH_TOKEN_COOKIE}=token-123; x=y`),
      ),
    ).toBe('token-123');
  });

  it('devuelve undefined si no hay cookie o está vacía', () => {
    expect(readRefreshCookie(requestWithCookie())).toBeUndefined();
    expect(readRefreshCookie(requestWithCookie('otra=1'))).toBeUndefined();
    expect(
      readRefreshCookie(requestWithCookie(`${REFRESH_TOKEN_COOKIE}=`)),
    ).toBeUndefined();
  });

  it('construye la cookie HttpOnly restringida a la ruta de auth', () => {
    const options = buildRefreshCookieOptions(configService);

    expect(options).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
  });

  it('marca la cookie como Secure en producción o con SameSite=none', () => {
    configValues['NODE_ENV'] = 'production';
    expect(buildRefreshCookieOptions(configService).secure).toBe(true);

    configValues['NODE_ENV'] = 'development';
    configValues['REFRESH_COOKIE_SAMESITE'] = 'none';
    const options = buildRefreshCookieOptions(configService);
    expect(options.sameSite).toBe('none');
    expect(options.secure).toBe(true);
  });

  it('escribe y limpia la cookie en la respuesta', () => {
    const resMock = {
      cookie: vi.fn(),
      clearCookie: vi.fn(),
    };
    const res = resMock as unknown as Response;

    setRefreshCookie(res, 'token-abc', configService);
    expect(resMock.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      'token-abc',
      expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
    );

    clearRefreshCookie(res, configService);
    expect(resMock.clearCookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
    );
  });
});

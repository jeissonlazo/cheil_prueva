import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthResult } from './auth.types.js';
import { AuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';
import { REFRESH_TOKEN_COOKIE } from './refresh-cookie.js';

const authResult: AuthResult = {
  accessToken: 'signed.jwt.token',
  tokenType: 'Bearer',
  expiresIn: '15m',
  user: {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'user@nts.local',
    firstName: 'Test',
    lastName: 'User',
    role: 'USER',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
};

describe('AuthController (refresh tokens en cookie)', () => {
  let controller: AuthController;
  let authService: {
    register: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };
  let res: {
    cookie: ReturnType<typeof vi.fn>;
    clearCookie: ReturnType<typeof vi.fn>;
  };
  let configService: { get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    authService = {
      register: vi.fn(),
      login: vi.fn(),
      refresh: vi.fn(),
      logout: vi.fn().mockResolvedValue(undefined),
    };
    res = { cookie: vi.fn(), clearCookie: vi.fn() };
    configService = {
      get: vi.fn((key: string, defaultValue?: string) => {
        const values: Record<string, string> = {
          NODE_ENV: 'development',
          REFRESH_TOKEN_TTL_DAYS: '30',
          REFRESH_COOKIE_SAMESITE: 'lax',
        };
        return values[key] ?? defaultValue;
      }),
    };

    controller = new AuthController(
      authService as unknown as AuthService,
      configService as unknown as ConfigService,
    );
  });

  function requestWithCookie(cookie?: string): Request {
    return { headers: cookie ? { cookie } : {} } as unknown as Request;
  }

  it('login devuelve la sesión y escribe la cookie HttpOnly', async () => {
    authService.login.mockResolvedValue({
      auth: authResult,
      refreshToken: 'refresh-token',
    });

    const result = await controller.login(
      { email: 'user@nts.local', password: 'Password123!' },
      res as unknown as Response,
    );

    expect(result).toBe(authResult);
    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      'refresh-token',
      expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
    );
  });

  it('register devuelve la sesión y escribe la cookie HttpOnly', async () => {
    authService.register.mockResolvedValue({
      auth: authResult,
      refreshToken: 'refresh-token',
    });

    const result = await controller.register(
      {
        email: 'user@nts.local',
        password: 'Password123!',
        firstName: 'Test',
        lastName: 'User',
      },
      res as unknown as Response,
    );

    expect(result).toBe(authResult);
    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      'refresh-token',
      expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }),
    );
  });

  it('refresh lee la cookie, rota el token y actualiza la cookie', async () => {
    authService.refresh.mockResolvedValue({
      auth: authResult,
      refreshToken: 'new-refresh-token',
    });

    const result = await controller.refresh(
      requestWithCookie(`${REFRESH_TOKEN_COOKIE}=old-refresh-token`),
      res as unknown as Response,
    );

    expect(authService.refresh).toHaveBeenCalledWith('old-refresh-token');
    expect(result).toBe(authResult);
    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      'new-refresh-token',
      expect.objectContaining({ httpOnly: true }),
    );
    expect(res.clearCookie).not.toHaveBeenCalled();
  });

  it('refresh limpia la cookie y propaga 401 cuando el token no es válido', async () => {
    authService.refresh.mockRejectedValue(
      new UnauthorizedException('Sesión no válida o expirada'),
    );

    await expect(
      controller.refresh(
        requestWithCookie(`${REFRESH_TOKEN_COOKIE}=invalid`),
        res as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(res.clearCookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it('logout revoca el token presentado y borra la cookie', async () => {
    await controller.logout(
      requestWithCookie(`${REFRESH_TOKEN_COOKIE}=refresh-token`),
      res as unknown as Response,
    );

    expect(authService.logout).toHaveBeenCalledWith('refresh-token');
    expect(res.clearCookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      expect.objectContaining({ httpOnly: true }),
    );
  });
});

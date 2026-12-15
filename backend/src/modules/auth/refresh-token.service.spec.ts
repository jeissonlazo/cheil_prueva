import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { RefreshTokenService } from './refresh-token.service.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const FAMILY_ID = '22222222-2222-4222-8222-222222222222';
const DAY_MS = 24 * 60 * 60 * 1000;

function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;
  let prisma: {
    refreshToken: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let configService: { get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    prisma = {
      refreshToken: {
        create: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    );
    configService = {
      get: vi.fn((key: string, defaultValue?: string) =>
        key === 'REFRESH_TOKEN_TTL_DAYS' ? '30' : defaultValue,
      ),
    };

    service = new RefreshTokenService(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
    );
  });

  describe('issue', () => {
    it('guarda solo el hash del token, con familia nueva y vigencia configurada', async () => {
      const before = Date.now();
      const issued = await service.issue(USER_ID);

      expect(issued.token.length).toBeGreaterThan(32);
      expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
      const data = prisma.refreshToken.create.mock.calls[0][0].data as {
        userId: string;
        familyId: string;
        tokenHash: string;
        expiresAt: Date;
      };
      expect(data.userId).toBe(USER_ID);
      expect(data.familyId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
      expect(data.tokenHash).toBe(hash(issued.token));
      expect(data.tokenHash).not.toBe(issued.token);
      expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(
        before + 30 * DAY_MS - 1000,
      );
      expect(data.expiresAt.getTime()).toBeLessThanOrEqual(
        Date.now() + 30 * DAY_MS,
      );
      expect(issued.expiresAt).toEqual(data.expiresAt);
    });
  });

  describe('rotate', () => {
    function storedToken(overrides: Record<string, unknown> = {}) {
      return {
        id: '33333333-3333-4333-8333-333333333333',
        userId: USER_ID,
        familyId: FAMILY_ID,
        tokenHash: hash('old-token'),
        expiresAt: new Date(Date.now() + DAY_MS),
        revokedAt: null,
        createdAt: new Date(),
        ...overrides,
      };
    }

    it('revoca el token usado y emite uno nuevo de la misma familia', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(storedToken());

      const rotated = await service.rotate('old-token');

      expect(prisma.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { tokenHash: hash('old-token') },
      });
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: '33333333-3333-4333-8333-333333333333', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
      const data = prisma.refreshToken.create.mock.calls[0][0].data as {
        userId: string;
        familyId: string;
        tokenHash: string;
        expiresAt: Date;
      };
      expect(data.userId).toBe(USER_ID);
      expect(data.familyId).toBe(FAMILY_ID);
      expect(data.tokenHash).toBe(hash(rotated.token));
      expect(rotated.token).not.toBe('old-token');
      expect(rotated.userId).toBe(USER_ID);
      expect(rotated.familyId).toBe(FAMILY_ID);
    });

    it('rechaza un token desconocido', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.rotate('unknown')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('revoca toda la familia si se reutiliza un token ya rotado', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(
        storedToken({ revokedAt: new Date() }),
      );

      await expect(service.rotate('old-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { familyId: FAMILY_ID, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('rechaza y revoca un token expirado', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(
        storedToken({ expiresAt: new Date(Date.now() - 1000) }),
      );

      await expect(service.rotate('old-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: '33333333-3333-4333-8333-333333333333' },
        data: { revokedAt: expect.any(Date) },
      });
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('revoca la familia si el token se consumió en otra petición concurrente', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(storedToken());
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.rotate('old-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
      expect(prisma.refreshToken.updateMany).toHaveBeenLastCalledWith({
        where: { familyId: FAMILY_ID, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('revocación', () => {
    it('revoca el token indicado por su hash', async () => {
      await service.revoke('token-a');

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { tokenHash: hash('token-a'), revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('no hace nada si no hay token', async () => {
      await service.revoke(undefined);
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('revoca todas las sesiones del usuario', async () => {
      await service.revokeAllForUser(USER_ID);

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: USER_ID, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service.js';

const DEFAULT_TTL_DAYS = 30;
const TOKEN_BYTES = 48;
const INVALID_SESSION_MESSAGE = 'Sesión no válida o expirada';

export interface IssuedRefreshToken {
  token: string;
  expiresAt: Date;
}

export interface RotatedRefreshToken extends IssuedRefreshToken {
  userId: string;
  familyId: string;
}

/** Vigencia del refresh token en días (variable REFRESH_TOKEN_TTL_DAYS). */
export function getRefreshTokenTtlDays(configService: ConfigService): number {
  const raw = configService.get<string | number>('REFRESH_TOKEN_TTL_DAYS');
  const value = typeof raw === 'number' ? raw : Number.parseInt(raw ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_TTL_DAYS;
}

export function getRefreshTokenTtlMs(configService: ConfigService): number {
  return getRefreshTokenTtlDays(configService) * 24 * 60 * 60 * 1000;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Refresh tokens opacos: se guarda solo su hash SHA-256.
 * Cada uso rota el token; reutilizar uno revocado invalida toda su familia.
 */
@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  get ttlMs(): number {
    return getRefreshTokenTtlMs(this.configService);
  }

  /** Crea un refresh token nuevo para el usuario (nueva familia de sesión). */
  async issue(
    userId: string,
    familyId: string = randomUUID(),
  ): Promise<IssuedRefreshToken> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const expiresAt = new Date(Date.now() + this.ttlMs);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashToken(token),
        expiresAt,
      },
    });

    return { token, expiresAt };
  }

  /** Valida y rota el token: revoca el actual y emite uno nuevo de la misma familia. */
  async rotate(token: string): Promise<RotatedRefreshToken> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!stored) {
      throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }

    // Un token ya rotado que vuelve a usarse indica posible robo: se revoca la familia.
    if (stored.revokedAt) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }

    const nextToken = randomBytes(TOKEN_BYTES).toString('base64url');
    const expiresAt = new Date(Date.now() + this.ttlMs);

    const rotated = await this.prisma.$transaction(async (tx) => {
      // Consumo condicional: si otra petición ya lo rotó, no se emite un token extra.
      const consumed = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (consumed.count === 0) {
        return false;
      }

      await tx.refreshToken.create({
        data: {
          userId: stored.userId,
          familyId: stored.familyId,
          tokenHash: hashToken(nextToken),
          expiresAt,
        },
      });
      return true;
    });

    if (!rotated) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }

    return {
      userId: stored.userId,
      familyId: stored.familyId,
      token: nextToken,
      expiresAt,
    };
  }

  /** Revoca un refresh token concreto (logout). */
  async revoke(token: string | undefined): Promise<void> {
    if (!token) {
      return;
    }

    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Revoca todas las sesiones de una familia (reutilización de token detectada). */
  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Revoca todas las sesiones activas del usuario. */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma, User } from '../../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { UsersService } from '../users/users.service.js';
import { buildPasswordResetEmail } from './password-reset-email.js';

const CODE_LENGTH = 5;
const CODE_RANGE = 10 ** CODE_LENGTH;
const BCRYPT_ROUNDS = 12;
const INVALID_CODE_MESSAGE =
  'El código de recuperación es inválido o ha expirado';

interface CodeCheckResult {
  user: User;
  resetCodeId: string;
}

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Envía un código de 5 dígitos si la cuenta existe y está activa.
   * No lanza error cuando el correo no está registrado para no revelar su existencia.
   */
  async requestCode(email: string): Promise<void> {
    const user = await this.usersService.findByEmail(email);
    if (!user || !user.isActive) {
      return;
    }

    const cooldownSeconds = this.getPositiveNumber(
      'PASSWORD_RESET_CODE_COOLDOWN_SECONDS',
      60,
    );
    const latestCode = await this.prisma.passwordResetCode.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    // Evita reenvíos masivos de correo si se solicita el código varias veces seguidas.
    if (
      latestCode &&
      Date.now() - latestCode.createdAt.getTime() < cooldownSeconds * 1000
    ) {
      return;
    }

    const ttlMinutes = this.getPositiveNumber(
      'PASSWORD_RESET_CODE_TTL_MINUTES',
      10,
    );
    const code = randomInt(0, CODE_RANGE).toString().padStart(CODE_LENGTH, '0');
    const codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);

    // Un único código vigente por usuario: se descartan los anteriores.
    await this.prisma.$transaction([
      this.prisma.passwordResetCode.deleteMany({ where: { userId: user.id } }),
      this.prisma.passwordResetCode.create({
        data: {
          userId: user.id,
          codeHash,
          expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
        },
      }),
    ]);

    const message = buildPasswordResetEmail(code, ttlMinutes);
    try {
      await this.mailService.sendEmail({
        to: user.email,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
    } catch (error) {
      // Se descarta el código para no dejar uno vigente que el usuario nunca recibió.
      this.logger.error(
        `No se pudo enviar el código de recuperación al usuario ${user.id}`,
        error instanceof Error ? error.stack : undefined,
      );
      await this.prisma.passwordResetCode.deleteMany({
        where: { userId: user.id },
      });
    }
  }

  /** Valida el código sin consumirlo (paso previo en la UI). Lanza 400 si no es válido. */
  async verifyCode(email: string, code: string): Promise<void> {
    await this.findValidCode(email, code);
  }

  /** Valida el código, lo consume y actualiza la contraseña del usuario. */
  async resetPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    const { user, resetCodeId } = await this.findValidCode(email, code);
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Marca el código como consumido de forma condicional para impedir que se reutilice.
      const consumed = await tx.passwordResetCode.updateMany({
        where: { id: resetCodeId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      if (consumed.count === 0) {
        throw new BadRequestException(INVALID_CODE_MESSAGE);
      }

      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });

      // Un cambio de contraseña invalida todas las sesiones activas del usuario.
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  private async findValidCode(
    email: string,
    code: string,
  ): Promise<CodeCheckResult> {
    const user = await this.usersService.findByEmail(email);
    if (!user || !user.isActive) {
      throw new BadRequestException(INVALID_CODE_MESSAGE);
    }

    const resetCode = await this.prisma.passwordResetCode.findFirst({
      where: { userId: user.id, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const maxAttempts = this.getPositiveNumber(
      'PASSWORD_RESET_CODE_MAX_ATTEMPTS',
      5,
    );

    if (
      !resetCode ||
      resetCode.expiresAt.getTime() <= Date.now() ||
      resetCode.attempts >= maxAttempts
    ) {
      throw new BadRequestException(INVALID_CODE_MESSAGE);
    }

    const matches = await bcrypt.compare(code, resetCode.codeHash);
    if (!matches) {
      await this.prisma.passwordResetCode.update({
        where: { id: resetCode.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException(INVALID_CODE_MESSAGE);
    }

    return { user, resetCodeId: resetCode.id };
  }

  private getPositiveNumber(key: string, fallback: number): number {
    const raw = this.configService.get<string | number>(key);
    const value =
      typeof raw === 'number' ? raw : Number.parseInt(raw ?? '', 10);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
}

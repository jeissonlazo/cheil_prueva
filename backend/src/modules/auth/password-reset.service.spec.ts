import { BadRequestException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import bcrypt from 'bcrypt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import type { User } from '../../generated/prisma/client.js';
import { UserRole } from '../../generated/prisma/enums.js';
import type { MailService } from '../mail/mail.service.js';
import type { UsersService } from '../users/users.service.js';
import { PasswordResetService } from './password-reset.service.js';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'user@nts.local',
    passwordHash: '',
    firstName: 'Test',
    lastName: 'User',
    role: UserRole.USER,
    isActive: true,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

function makeResetCode(overrides: Record<string, unknown> = {}) {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    userId: '11111111-1111-4111-8111-111111111111',
    codeHash: '',
    attempts: 0,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    consumedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let prisma: {
    passwordResetCode: {
      findFirst: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    user: { update: ReturnType<typeof vi.fn> };
    refreshToken: { updateMany: ReturnType<typeof vi.fn> };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let usersService: { findByEmail: ReturnType<typeof vi.fn> };
  let mailService: { sendEmail: ReturnType<typeof vi.fn> };
  let configService: { get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    prisma = {
      passwordResetCode: {
        findFirst: vi.fn(),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: { update: vi.fn().mockResolvedValue({}) },
      refreshToken: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    );

    usersService = { findByEmail: vi.fn() };
    mailService = { sendEmail: vi.fn().mockResolvedValue(undefined) };
    configService = {
      get: vi.fn((key: string, defaultValue?: string) => {
        const values: Record<string, string> = {
          PASSWORD_RESET_CODE_TTL_MINUTES: '10',
          PASSWORD_RESET_CODE_MAX_ATTEMPTS: '5',
          PASSWORD_RESET_CODE_COOLDOWN_SECONDS: '60',
        };
        return values[key] ?? defaultValue;
      }),
    };

    service = new PasswordResetService(
      prisma as unknown as PrismaService,
      usersService as unknown as UsersService,
      mailService as unknown as MailService,
      configService as unknown as ConfigService,
    );
  });

  describe('requestCode', () => {
    it('no envía correo ni crea código si el correo no está registrado', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await service.requestCode('nadie@nts.local');

      expect(prisma.passwordResetCode.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(mailService.sendEmail).not.toHaveBeenCalled();
    });

    it('no envía correo si la cuenta está inactiva', async () => {
      usersService.findByEmail.mockResolvedValue(makeUser({ isActive: false }));

      await service.requestCode('user@nts.local');

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(mailService.sendEmail).not.toHaveBeenCalled();
    });

    it('respeta el tiempo de espera entre solicitudes', async () => {
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ createdAt: new Date(Date.now() - 10_000) }),
      );

      await service.requestCode('user@nts.local');

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(mailService.sendEmail).not.toHaveBeenCalled();
    });

    it('genera un código de 5 dígitos, lo guarda hasheado y lo envía por correo', async () => {
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(null);

      let storedData:
        { userId: string; codeHash: string; expiresAt: Date } | undefined;
      prisma.passwordResetCode.create.mockImplementation(
        async (args: {
          data: { userId: string; codeHash: string; expiresAt: Date };
        }) => {
          storedData = args.data;
          return makeResetCode({ codeHash: args.data.codeHash });
        },
      );

      const before = Date.now();
      await service.requestCode('user@nts.local');

      expect(prisma.passwordResetCode.deleteMany).toHaveBeenCalledWith({
        where: { userId: '11111111-1111-4111-8111-111111111111' },
      });
      expect(storedData).toBeDefined();
      expect(storedData?.userId).toBe('11111111-1111-4111-8111-111111111111');

      const expiresIn = (storedData?.expiresAt.getTime() ?? 0) - before;
      expect(expiresIn).toBeGreaterThanOrEqual(10 * 60 * 1000 - 1000);
      expect(expiresIn).toBeLessThanOrEqual(10 * 60 * 1000 + 1000);

      expect(mailService.sendEmail).toHaveBeenCalledTimes(1);
      const mail = mailService.sendEmail.mock.calls[0][0] as {
        to: string;
        subject: string;
        html: string;
        text: string;
      };
      expect(mail.to).toBe('user@nts.local');

      const match = /Tu código de verificación es: (\d{5})/.exec(mail.text);
      expect(match).not.toBeNull();
      const code = match?.[1] ?? '';
      expect(mail.html).toContain(code);
      expect(storedData?.codeHash).not.toBe(code);
      expect(await bcrypt.compare(code, storedData?.codeHash ?? '')).toBe(true);
    });

    it('descarta el código si el envío del correo falla', async () => {
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(null);
      prisma.passwordResetCode.create.mockResolvedValue(makeResetCode());
      mailService.sendEmail.mockRejectedValue(
        new Error('Resend respondió 500'),
      );

      const loggerSpy = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      try {
        await expect(
          service.requestCode('user@nts.local'),
        ).resolves.toBeUndefined();
      } finally {
        loggerSpy.mockRestore();
      }

      expect(prisma.passwordResetCode.deleteMany).toHaveBeenCalledTimes(2);
      expect(prisma.passwordResetCode.deleteMany).toHaveBeenLastCalledWith({
        where: { userId: '11111111-1111-4111-8111-111111111111' },
      });
    });
  });

  describe('verifyCode', () => {
    it('acepta un código vigente y no incrementa intentos', async () => {
      const codeHash = await bcrypt.hash('12345', 4);
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ codeHash }),
      );

      await expect(
        service.verifyCode('user@nts.local', '12345'),
      ).resolves.toBeUndefined();

      expect(prisma.passwordResetCode.update).not.toHaveBeenCalled();
    });

    it('incrementa los intentos cuando el código es incorrecto', async () => {
      const codeHash = await bcrypt.hash('12345', 4);
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ codeHash }),
      );

      await expect(
        service.verifyCode('user@nts.local', '00000'),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.passwordResetCode.update).toHaveBeenCalledWith({
        where: { id: '22222222-2222-4222-8222-222222222222' },
        data: { attempts: { increment: 1 } },
      });
    });

    it('rechaza un código expirado', async () => {
      const codeHash = await bcrypt.hash('12345', 4);
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ codeHash, expiresAt: new Date(Date.now() - 1000) }),
      );

      await expect(
        service.verifyCode('user@nts.local', '12345'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.passwordResetCode.update).not.toHaveBeenCalled();
    });

    it('rechaza un código que agotó los intentos permitidos', async () => {
      const codeHash = await bcrypt.hash('12345', 4);
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ codeHash, attempts: 5 }),
      );

      await expect(
        service.verifyCode('user@nts.local', '12345'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.passwordResetCode.update).not.toHaveBeenCalled();
    });

    it('rechaza cuando el usuario no existe con el mismo mensaje genérico', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(
        service.verifyCode('nadie@nts.local', '12345'),
      ).rejects.toThrow('El código de recuperación es inválido o ha expirado');
    });
  });

  describe('resetPassword', () => {
    it('marca el código como consumido y guarda la nueva contraseña hasheada', async () => {
      const codeHash = await bcrypt.hash('12345', 4);
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ codeHash }),
      );

      await service.resetPassword('user@nts.local', '12345', 'NuevaClave123!');

      expect(prisma.passwordResetCode.updateMany).toHaveBeenCalledWith({
        where: { id: '22222222-2222-4222-8222-222222222222', consumedAt: null },
        data: { consumedAt: expect.any(Date) },
      });
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
      const updateArg = prisma.user.update.mock.calls[0][0] as {
        where: { id: string };
        data: { passwordHash: string };
      };
      expect(updateArg.where).toEqual({
        id: '11111111-1111-4111-8111-111111111111',
      });
      expect(updateArg.data.passwordHash).not.toBe('NuevaClave123!');
      expect(
        await bcrypt.compare('NuevaClave123!', updateArg.data.passwordHash),
      ).toBe(true);
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          userId: '11111111-1111-4111-8111-111111111111',
          revokedAt: null,
        },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('no actualiza la contraseña si el código es inválido', async () => {
      const codeHash = await bcrypt.hash('12345', 4);
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ codeHash }),
      );

      await expect(
        service.resetPassword('user@nts.local', '00000', 'NuevaClave123!'),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('no actualiza la contraseña si el código ya fue consumido en otra petición', async () => {
      const codeHash = await bcrypt.hash('12345', 4);
      usersService.findByEmail.mockResolvedValue(makeUser());
      prisma.passwordResetCode.findFirst.mockResolvedValue(
        makeResetCode({ codeHash }),
      );
      prisma.passwordResetCode.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.resetPassword('user@nts.local', '12345', 'NuevaClave123!'),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import type { User } from '../../generated/prisma/client.js';
import { UserRole } from '../../generated/prisma/enums.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import type { PasswordResetService } from './password-reset.service.js';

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

describe('AuthService', () => {
  let service: AuthService;
  let usersService: {
    findByEmail: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    toPublicUser: ReturnType<typeof vi.fn>;
  };
  let jwtService: { signAsync: ReturnType<typeof vi.fn> };
  let configService: { get: ReturnType<typeof vi.fn> };
  let passwordResetService: {
    requestCode: ReturnType<typeof vi.fn>;
    verifyCode: ReturnType<typeof vi.fn>;
    resetPassword: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    usersService = {
      findByEmail: vi.fn(),
      findById: vi.fn(),
      create: vi.fn(),
      toPublicUser: vi.fn((user: User) => ({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })),
    };
    jwtService = { signAsync: vi.fn().mockResolvedValue('signed.jwt.token') };
    configService = {
      get: vi.fn((key: string, defaultValue?: string) =>
        key === 'JWT_EXPIRES_IN' ? '15m' : defaultValue,
      ),
    };

    passwordResetService = {
      requestCode: vi.fn().mockResolvedValue(undefined),
      verifyCode: vi.fn().mockResolvedValue(undefined),
      resetPassword: vi.fn().mockResolvedValue(undefined),
    };

    service = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      passwordResetService as unknown as PasswordResetService,
    );
  });

  describe('register', () => {
    it('crea un usuario USER con la contraseña hasheada y normaliza los datos', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      usersService.create.mockImplementation(async (data: Partial<User>) =>
        makeUser({
          email: data.email,
          passwordHash: data.passwordHash,
          firstName: data.firstName,
          lastName: data.lastName,
          role: data.role,
        }),
      );

      const result = await service.register({
        email: '  Nuevo@NTS.local ',
        password: 'Password123!',
        firstName: ' Ana ',
        lastName: ' López ',
      });

      expect(usersService.create).toHaveBeenCalledTimes(1);
      const createArg = usersService.create.mock.calls[0][0] as {
        email: string;
        passwordHash: string;
        firstName: string;
        lastName: string;
        role: UserRole;
      };
      expect(createArg.email).toBe('nuevo@nts.local');
      expect(createArg.firstName).toBe('Ana');
      expect(createArg.lastName).toBe('López');
      expect(createArg.role).toBe(UserRole.USER);
      expect(createArg.passwordHash).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', createArg.passwordHash)).toBe(
        true,
      );
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.tokenType).toBe('Bearer');
      expect(result.expiresIn).toBe('15m');
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: '11111111-1111-4111-8111-111111111111',
        role: UserRole.USER,
      });
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.role).toBe(UserRole.USER);
    });

    it('rechaza un correo ya registrado con 409', async () => {
      usersService.findByEmail.mockResolvedValue(makeUser());

      await expect(
        service.register({
          email: 'user@nts.local',
          password: 'Password123!',
          firstName: 'Test',
          lastName: 'User',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(usersService.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('rechaza un correo inexistente con mensaje genérico', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nadie@nts.local', password: 'Password123!' }),
      ).rejects.toThrow('Credenciales inválidas');
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('rechaza una cuenta inactiva', async () => {
      usersService.findByEmail.mockResolvedValue(makeUser({ isActive: false }));

      await expect(
        service.login({ email: 'user@nts.local', password: 'Password123!' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rechaza una contraseña incorrecta', async () => {
      const passwordHash = await bcrypt.hash('Correcta123!', 4);
      usersService.findByEmail.mockResolvedValue(makeUser({ passwordHash }));

      await expect(
        service.login({ email: 'user@nts.local', password: 'Incorrecta123!' }),
      ).rejects.toThrow('Credenciales inválidas');
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('devuelve el token y el usuario público cuando las credenciales son válidas', async () => {
      const passwordHash = await bcrypt.hash('Correcta123!', 4);
      usersService.findByEmail.mockResolvedValue(makeUser({ passwordHash }));

      const result = await service.login({
        email: 'USER@NTS.LOCAL',
        password: 'Correcta123!',
      });

      expect(usersService.findByEmail).toHaveBeenCalledWith('user@nts.local');
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: '11111111-1111-4111-8111-111111111111',
        role: UserRole.USER,
      });
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.tokenType).toBe('Bearer');
      expect(result.expiresIn).toBe('15m');
      expect(result.user).not.toHaveProperty('passwordHash');
    });
  });

  describe('recuperación de contraseña', () => {
    it('forgotPassword solicita el código y devuelve un mensaje genérico', async () => {
      const result = await service.forgotPassword({ email: 'user@nts.local' });

      expect(passwordResetService.requestCode).toHaveBeenCalledWith(
        'user@nts.local',
      );
      expect(result).toEqual({
        message:
          'Si el correo está registrado, recibirás un código de recuperación.',
      });
    });

    it('verifyResetCode delega la validación del código', async () => {
      const result = await service.verifyResetCode({
        email: 'user@nts.local',
        code: '12345',
      });

      expect(passwordResetService.verifyCode).toHaveBeenCalledWith(
        'user@nts.local',
        '12345',
      );
      expect(result).toEqual({ valid: true });
    });

    it('resetPassword delega el cambio de contraseña', async () => {
      const result = await service.resetPassword({
        email: 'user@nts.local',
        code: '12345',
        newPassword: 'Nueva123!',
      });

      expect(passwordResetService.resetPassword).toHaveBeenCalledWith(
        'user@nts.local',
        '12345',
        'Nueva123!',
      );
      expect(result).toEqual({
        message: 'Contraseña actualizada correctamente',
      });
    });

    it('propaga el error cuando el código es inválido', async () => {
      passwordResetService.resetPassword.mockRejectedValue(
        new BadRequestException(
          'El código de recuperación es inválido o ha expirado',
        ),
      );

      await expect(
        service.resetPassword({
          email: 'user@nts.local',
          code: '00000',
          newPassword: 'Nueva123!',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});

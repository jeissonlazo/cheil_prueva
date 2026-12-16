import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { User } from '../../generated/prisma/client.js';
import { UserRole } from '../../generated/prisma/enums.js';
import { UsersService } from '../users/users.service.js';
import type {
  AuthIssued,
  AuthResult,
  MessageResult,
  VerifyResetCodeResult,
} from './auth.types.js';
import type { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { ResetPasswordDto } from './dto/reset-password.dto.js';
import type { VerifyResetCodeDto } from './dto/verify-reset-code.dto.js';
import { PasswordResetService } from './password-reset.service.js';
import { RefreshTokenService } from './refresh-token.service.js';

const BCRYPT_ROUNDS = 12;
const FORGOT_PASSWORD_MESSAGE =
  'Si el correo está registrado, recibirás un código de recuperación.';
const PASSWORD_RESET_SUCCESS_MESSAGE = 'Contraseña actualizada correctamente';
const INVALID_SESSION_MESSAGE = 'Sesión no válida o expirada';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly passwordResetService: PasswordResetService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  /** Registro público: siempre crea un usuario USER y devuelve la sesión. */
  async register(dto: RegisterDto): Promise<AuthIssued> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersService.findByEmail(email);

    if (existing) {
      throw new ConflictException('El correo electrónico ya está registrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.usersService.create({
      email,
      passwordHash,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      role: UserRole.USER,
    });

    return this.issueSession(user);
  }

  async login(dto: LoginDto): Promise<AuthIssued> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(email);

    // Mensaje genérico: no revelar si la cuenta existe o está inactiva.
    const invalidCredentials = () =>
      new UnauthorizedException('Credenciales inválidas');

    if (!user || !user.isActive) {
      throw invalidCredentials();
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw invalidCredentials();
    }

    return this.issueSession(user);
  }

  /**
   * Renueva la sesión con un refresh token válido y lo rota.
   * Lanza 401 si el token no existe, expiró, fue revocado o el usuario está inactivo.
   */
  async refresh(refreshToken: string | undefined): Promise<AuthIssued> {
    if (!refreshToken) {
      throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }

    const rotated = await this.refreshTokenService.rotate(refreshToken);
    const user = await this.usersService.findById(rotated.userId);

    if (!user || !user.isActive) {
      await this.refreshTokenService.revokeFamily(rotated.familyId);
      throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }

    const auth = await this.buildAuthResult(user);
    return { auth, refreshToken: rotated.token };
  }

  private async issueSession(user: User): Promise<AuthIssued> {
    const auth = await this.buildAuthResult(user);
    const { token } = await this.refreshTokenService.issue(user.id);
    return { auth, refreshToken: token };
  }

  private async buildAuthResult(user: User): Promise<AuthResult> {
    const payload = { sub: user.id, role: user.role, jti: randomUUID() };
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '15m'),
      user: this.usersService.toPublicUser(user),
    };
  }

  /**
   * Solicita el envío de un código de recuperación.
   * La respuesta es siempre genérica para no revelar si el correo está registrado.
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<MessageResult> {
    await this.passwordResetService.requestCode(dto.email);
    return { message: FORGOT_PASSWORD_MESSAGE };
  }

  /** Valida el código de 5 dígitos sin consumirlo. */
  async verifyResetCode(
    dto: VerifyResetCodeDto,
  ): Promise<VerifyResetCodeResult> {
    await this.passwordResetService.verifyCode(dto.email, dto.code);
    return { valid: true };
  }

  /** Cambia la contraseña usando el código de recuperación. */
  async resetPassword(dto: ResetPasswordDto): Promise<MessageResult> {
    await this.passwordResetService.resetPassword(
      dto.email,
      dto.code,
      dto.newPassword,
    );
    return { message: PASSWORD_RESET_SUCCESS_MESSAGE };
  }

  /** Revoca el refresh token presentado (si existe). El access token es sin estado. */
  async logout(refreshToken: string | undefined): Promise<void> {
    await this.refreshTokenService.revoke(refreshToken);
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import type {
  AuthResult,
  MessageResult,
  VerifyResetCodeResult,
} from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { VerifyResetCodeDto } from './dto/verify-reset-code.dto.js';
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from './refresh-cookie.js';
import type { PublicUser } from '../users/users.types.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  /** Registro público (rol USER). Devuelve la misma sesión que el login. */
  @Public()
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResult> {
    const { auth, refreshToken } = await this.authService.register(dto);
    setRefreshCookie(res, refreshToken, this.configService);
    return auth;
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResult> {
    const { auth, refreshToken } = await this.authService.login(dto);
    setRefreshCookie(res, refreshToken, this.configService);
    return auth;
  }

  /**
   * Renueva el access token usando la cookie HttpOnly de refresh.
   * Rota el refresh token y actualiza la cookie.
   */
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResult> {
    const refreshToken = readRefreshCookie(req);

    try {
      const { auth, refreshToken: nextRefreshToken } =
        await this.authService.refresh(refreshToken);
      setRefreshCookie(res, nextRefreshToken, this.configService);
      return auth;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        clearRefreshCookie(res, this.configService);
      }
      throw error;
    }
  }

  /** Solicita por correo un código de recuperación de 5 dígitos. Respuesta genérica. */
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<MessageResult> {
    return this.authService.forgotPassword(dto);
  }

  /** Valida el código de recuperación antes de pedir la nueva contraseña. */
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('verify-reset-code')
  verifyResetCode(
    @Body() dto: VerifyResetCodeDto,
  ): Promise<VerifyResetCodeResult> {
    return this.authService.verifyResetCode(dto);
  }

  /** Restablece la contraseña con el código recibido por correo. */
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto): Promise<MessageResult> {
    return this.authService.resetPassword(dto);
  }

  @Get('me')
  me(@CurrentUser() user: PublicUser): PublicUser {
    return user;
  }

  /** Revoca el refresh token y borra la cookie de sesión. */
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(readRefreshCookie(req));
    clearRefreshCookie(res, this.configService);
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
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
import type { PublicUser } from '../users/users.types.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Registro público (rol USER). Devuelve la misma sesión que el login. */
  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto): Promise<AuthResult> {
    return this.authService.register(dto);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() dto: LoginDto): Promise<AuthResult> {
    return this.authService.login(dto);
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

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(): void {
    this.authService.logout();
  }
}

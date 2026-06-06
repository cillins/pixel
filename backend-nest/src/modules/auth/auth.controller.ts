import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { Public } from '../../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { PasswordResetService } from './password-reset.service';
import {
  AuthTokensDto,
  LoginDto,
  LoginSchema,
  RefreshDto,
  RefreshSchema,
  RegisterDto,
  RegisterSchema,
  UserPayloadDto,
} from './dto/auth.dto';
import {
  ForgotPasswordDto,
  ForgotPasswordResponseDto,
  ForgotPasswordSchema,
  ResetPasswordDto,
  ResetPasswordResponseDto,
  ResetPasswordSchema,
  VerifyResetTokenDto,
  VerifyResetTokenResponseDto,
  VerifyResetTokenSchema,
} from './dto/password-reset.dto';
import { JwtClaims } from './auth.service';

@ApiTags('auth')
@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(200)
  @ApiOperation({ operationId: 'register', summary: 'Register a new user' })
  @ApiOkResponse({ type: AuthTokensDto, description: 'Successful Response' })
  async register(
    @Body(new ZodValidationPipe(RegisterSchema)) dto: RegisterDto,
  ) {
    const user = await this.auth.register(dto);
    return { data: await this.auth.issueTokens(user) };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ operationId: 'login', summary: 'Login with username/password' })
  @ApiOkResponse({ type: AuthTokensDto, description: 'Successful Response' })
  async login(@Body(new ZodValidationPipe(LoginSchema)) dto: LoginDto) {
    const user = await this.auth.login(dto);
    return { data: await this.auth.issueTokens(user) };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ operationId: 'refresh', summary: 'Rotate refresh token' })
  @ApiOkResponse({ type: AuthTokensDto, description: 'Successful Response' })
  async refresh(
    @Body(new ZodValidationPipe(RefreshSchema)) dto: RefreshDto,
  ) {
    const tokens = await this.auth.refresh(dto.refresh_token);
    return { data: tokens };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ operationId: 'logout', summary: 'Revoke refresh token' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async logout(@Body(new ZodValidationPipe(RefreshSchema)) dto: RefreshDto) {
    await this.auth.logout(dto.refresh_token);
    return { data: { revoked: true } };
  }

  @Get('me')
  @ApiOperation({ operationId: 'me', summary: 'Current user info' })
  @ApiOkResponse({ type: UserPayloadDto, description: 'Successful Response' })
  async me(@CurrentUser() claims: JwtClaims | null) {
    if (!claims) {
      // Belt and braces — the global JwtAuthGuard will already have rejected
      // unauthenticated requests before this handler runs.
      return { data: null };
    }
    return { data: await this.auth.getUserById(claims.sub) };
  }

  // ===== password reset (1:1 with backend/src/api/auth_password_reset.py) =====

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ operationId: 'forgot_password', summary: 'Request a password-reset email' })
  @ApiOkResponse({ type: ForgotPasswordResponseDto, description: 'Successful Response' })
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ForgotPasswordDto,
  ) {
    // Always return the same generic message — never leak whether the
    // email is registered. The actual `sent` flag is internal.
    await this.passwordReset.requestReset(dto.email);
    return {
      data: { message: 'If the email exists, a reset link has been sent' },
    };
  }

  @Public()
  @Post('verify-reset-token')
  @HttpCode(200)
  @ApiOperation({ operationId: 'verify_reset_token', summary: 'Check if a reset token is still valid' })
  @ApiOkResponse({ type: VerifyResetTokenResponseDto, description: 'Successful Response' })
  async verifyResetToken(
    @Body(new ZodValidationPipe(VerifyResetTokenSchema)) dto: VerifyResetTokenDto,
  ) {
    // Python returns 400 on bad token; we mirror that with a 4xx.
    const result = await this.passwordReset.verifyToken(dto.token);
    if (!result) {
      throw new BadRequestException({
        code: '4000',
        message: 'Invalid or expired reset token',
      });
    }
    return {
      data: { valid: true, user_id: result.userId, email: result.email },
    };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ operationId: 'reset_password', summary: 'Apply a new password using a valid token' })
  @ApiOkResponse({ type: ResetPasswordResponseDto, description: 'Successful Response' })
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordSchema)) dto: ResetPasswordDto,
  ) {
    const result = await this.passwordReset.reset(dto.token, dto.new_password);
    return {
      data: { user_id: result.userId, email: result.email },
    };
  }
}

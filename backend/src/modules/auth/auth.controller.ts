import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { mkdirSync, writeFileSync } from 'fs';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import type { Request, Response } from 'express';
import { ResponseModel } from '../../common/dto/response.dto';
import { Public } from '../../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { PasswordResetService } from './password-reset.service';
import { OAuthService, OAuthProvider } from './oauth.service';

// ============================================================
// Cookie 配置 — 与 Python cookie_utils.py 保持一致
// ============================================================
const REFRESH_TOKEN_COOKIE = 'refresh_token';
const SESSION_FLAG_COOKIE = '__pixel_session';
const ACCESS_TOKEN_COOKIE = '__pixel_access';

const REFRESH_COOKIE_PATH = '/api/v1/auth';
const SESSION_COOKIE_PATH = '/';
const ACCESS_COOKIE_PATH = '/';

const IS_SECURE = process.env.NODE_ENV === 'production';

/** OAuth 临时 cookie（PKCE verifier + state）*/
const OAUTH_VERIFIER_COOKIE = '__pixel_oauth_verifier';
const OAUTH_STATE_COOKIE = '__pixel_oauth_state';
const OAUTH_COOKIE_MAX_AGE = 10 * 60; // 10 分钟

/** access token cookie 最大存活时间（秒）— 30 分钟 */
const ACCESS_MAX_AGE = 30 * 60;
/** refresh token cookie 最大存活时间（秒）— 14 天 */
const REFRESH_MAX_AGE = 14 * 86_400;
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
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
    private readonly oauthService: OAuthService,
  ) {}

  // ============================================================
  // Cookie helpers
  // ============================================================

  private setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      maxAge: REFRESH_MAX_AGE * 1000,
      path: REFRESH_COOKIE_PATH,
      httpOnly: true,
      secure: IS_SECURE,
      sameSite: 'lax',
    });
    res.cookie(SESSION_FLAG_COOKIE, 'active', {
      maxAge: REFRESH_MAX_AGE * 1000,
      path: SESSION_COOKIE_PATH,
      httpOnly: false,
      secure: IS_SECURE,
      sameSite: 'lax',
    });
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
      maxAge: ACCESS_MAX_AGE * 1000,
      path: ACCESS_COOKIE_PATH,
      httpOnly: false,
      secure: IS_SECURE,
      sameSite: 'lax',
    });
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie(REFRESH_TOKEN_COOKIE, { path: REFRESH_COOKIE_PATH, httpOnly: true, secure: IS_SECURE, sameSite: 'lax' });
    res.clearCookie(SESSION_FLAG_COOKIE, { path: SESSION_COOKIE_PATH, httpOnly: false, secure: IS_SECURE, sameSite: 'lax' });
    res.clearCookie(ACCESS_TOKEN_COOKIE, { path: ACCESS_COOKIE_PATH, httpOnly: false, secure: IS_SECURE, sameSite: 'lax' });
  }

  @Public()
  @Post('register')
  @HttpCode(200)
  @ApiOperation({ operationId: 'register', summary: 'Register a new user' })
  @ApiOkResponse({ type: AuthTokensDto, description: 'Successful Response' })
  async register(
    @Body(new ZodValidationPipe(RegisterSchema)) dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.register(dto);
    const tokens = await this.auth.issueTokens(user);
    this.setAuthCookies(res, tokens.access_token, tokens.refresh_token);
    return { data: tokens };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ operationId: 'login', summary: 'Login with username/password' })
  @ApiOkResponse({ type: AuthTokensDto, description: 'Successful Response' })
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.login(dto);
    const tokens = await this.auth.issueTokens(user);
    this.setAuthCookies(res, tokens.access_token, tokens.refresh_token);
    return { data: tokens };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ operationId: 'refresh', summary: 'Rotate refresh token' })
  @ApiOkResponse({ type: AuthTokensDto, description: 'Successful Response' })
  async refresh(
    @Body() body: Record<string, unknown>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // 优先从 HttpOnly cookie 读取 refresh token，回退到请求体（向后兼容）
    const refreshToken =
      (req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined) ??
      (body as unknown as RefreshDto).refresh_token;
    if (!refreshToken) {
      throw new BadRequestException({ code: '4000', message: 'Missing refresh_token' });
    }
    const tokens = await this.auth.refresh(refreshToken);
    this.setAuthCookies(res, tokens.access_token, tokens.refresh_token);
    return { data: tokens };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ operationId: 'logout', summary: 'Revoke refresh token' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async logout(
    @Body() body: Record<string, unknown>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken =
      (req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined) ??
      (body as unknown as RefreshDto).refresh_token;
    if (refreshToken) {
      try { await this.auth.logout(refreshToken); } catch { /* ignore */ }
    }
    this.clearAuthCookies(res);
    return { data: { revoked: true } };
  }

  @Get('me')
  @ApiOperation({ operationId: 'me', summary: 'Current user info' })
  @ApiOkResponse({ type: UserPayloadDto, description: 'Successful Response' })
  async me(@CurrentUser() claims: JwtClaims | null) {
    if (!claims) {
      return { data: null };
    }
    return { data: await this.auth.getUserById(claims.sub) };
  }

  // ===== Session management =====

  @Get('session')
  @ApiOperation({ operationId: 'get_session', summary: 'Current session details' })
  @ApiOkResponse({ type: ResponseModel })
  async getSession(@CurrentUser() claims: JwtClaims) {
    return { data: await this.auth.getCurrentSession(claims) };
  }

  @Get('sessions')
  @ApiOperation({ operationId: 'list_sessions', summary: 'List user sessions' })
  @ApiOkResponse({ type: ResponseModel })
  async listSessions(
    @CurrentUser() claims: JwtClaims,
    @Query('include_inactive') includeInactive?: string,
  ) {
    const include = includeInactive === 'true' || includeInactive === '1';
    return { data: await this.auth.listSessions(claims.sub, include) };
  }

  @Delete('sessions/:sessionId')
  @ApiOperation({ operationId: 'revoke_session', summary: 'Revoke a specific session' })
  @ApiOkResponse({ type: ResponseModel })
  async revokeSession(
    @CurrentUser() claims: JwtClaims,
    @Param('sessionId') sessionId: string,
  ) {
    return { data: await this.auth.revokeSession(claims.sub, sessionId, claims.sid) };
  }

  @Post('logout-all')
  @HttpCode(200)
  @ApiOperation({ operationId: 'logout_all', summary: 'Logout from all devices' })
  @ApiOkResponse({ type: ResponseModel })
  async logoutAll(@CurrentUser() claims: JwtClaims) {
    return { data: await this.auth.revokeAllSessions(claims.sub) };
  }

  @Post('avatar')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiOperation({ operationId: 'upload_avatar', summary: 'Upload user avatar' })
  @ApiOkResponse({ type: ResponseModel })
  async uploadAvatar(
    @CurrentUser() claims: JwtClaims,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException({ code: '4000', message: 'No file uploaded' });
    }
    // Validate file type
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      throw new BadRequestException({
        code: '4000',
        message: 'Only JPG, PNG, and WebP images are allowed',
      });
    }
    // Save avatar to local storage
    const baseDir = process.env.LOCAL_STORAGE_DIR ?? './uploads';
    const avatarDir = `${baseDir}/avatars/${claims.sub}`;
    mkdirSync(avatarDir, { recursive: true });
    const filename = `${Date.now()}.png`;
    const filepath = `${avatarDir}/${filename}`;
    writeFileSync(filepath, file.buffer);
    const avatarUrl = `/files/avatars/${claims.sub}/${filename}`;
    await this.auth.updateAvatarUrl(claims.sub, avatarUrl);
    return { data: { avatar_url: avatarUrl } };
  }

  // ===== OAuth login (via openid-client) =====

  @Public()
  @Get('github')
  @ApiOperation({ operationId: 'github_login', summary: 'Redirect to GitHub OAuth' })
  async githubLogin(@Res({ passthrough: true }) res: Response) {
    return this.oauthRedirect('github', res);
  }

  @Public()
  @Get('github/callback')
  @ApiOperation({ operationId: 'github_callback', summary: 'GitHub OAuth callback' })
  async githubCallback(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.oauthCallback('github', req, res);
  }

  @Public()
  @Get('google')
  @ApiOperation({ operationId: 'google_login', summary: 'Redirect to Google OAuth' })
  async googleLogin(@Res({ passthrough: true }) res: Response) {
    return this.oauthRedirect('google', res);
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({ operationId: 'google_callback', summary: 'Google OAuth callback' })
  async googleCallback(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.oauthCallback('google', req, res);
  }

  // ─── OAuth helpers ──────────────────────────────────────

  private async oauthRedirect(provider: OAuthProvider, res: Response): Promise<void> {
    const { url, codeVerifier, state } = await this.oauthService.getAuthorizationUrl(provider);

    // Store PKCE verifier + state in short-lived signed cookies
    res.cookie(OAUTH_VERIFIER_COOKIE, codeVerifier, {
      maxAge: OAUTH_COOKIE_MAX_AGE * 1000,
      path: `/api/v1/auth/${provider}/callback`,
      httpOnly: true,
      secure: IS_SECURE,
      sameSite: 'lax',
    });
    res.cookie(OAUTH_STATE_COOKIE, state, {
      maxAge: OAUTH_COOKIE_MAX_AGE * 1000,
      path: `/api/v1/auth/${provider}/callback`,
      httpOnly: true,
      secure: IS_SECURE,
      sameSite: 'lax',
    });

    res.redirect(url);
  }

  private async oauthCallback(provider: OAuthProvider, req: Request, res: Response): Promise<void> {
    const codeVerifier = req.cookies?.[OAUTH_VERIFIER_COOKIE] as string | undefined;
    const state = req.cookies?.[OAUTH_STATE_COOKIE] as string | undefined;

    // Clear temporary OAuth cookies
    res.clearCookie(OAUTH_VERIFIER_COOKIE, { path: `/api/v1/auth/${provider}/callback` });
    res.clearCookie(OAUTH_STATE_COOKIE, { path: `/api/v1/auth/${provider}/callback` });

    if (!codeVerifier) {
      this.logger.error(`${provider} OAuth callback missing code_verifier cookie`);
      throw new BadRequestException({ code: '4000', message: 'OAuth session expired. Please try again.' });
    }

    // Build the full callback URL for openid-client
    const currentUrl = new URL(`${req.protocol}://${req.get('host')}${req.originalUrl}`);

    // Exchange authorization code for tokens
    const tokens = await this.oauthService.handleCallback(provider, currentUrl, codeVerifier, state);

    // Fetch user profile from the provider
    const oauthUser = await this.oauthService.fetchUserProfile(provider, tokens.access_token);

    // Find or create user, then issue our own JWT tokens
    const user = await this.auth.findOrCreateOAuthUser(oauthUser);
    const appTokens = await this.auth.issueTokens(user);
    this.setAuthCookies(res, appTokens.access_token, appTokens.refresh_token);

    // Redirect to frontend with tokens
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/auth/callback?access_token=${appTokens.access_token}&refresh_token=${appTokens.refresh_token}`);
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

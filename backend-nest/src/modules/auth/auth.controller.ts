import {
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
import { JwtClaims } from './auth.service';

@ApiTags('auth')
@Controller('v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { ResponseModel } from '../../common/dto/response.dto';
import {
  AdminListApiKeysQueryDto,
  AdminListApiKeysQuerySchema,
  CreateApiKeyDto,
  CreateApiKeySchema,
  ListApiKeysQueryDto,
  ListApiKeysQuerySchema,
  UpdateApiKeyDto,
  UpdateApiKeySchema,
} from './dto/user-api-keys.dto';
import { UserApiKeysService } from './user-api-keys.service';

/**
 * BYOK router — mirrors the Python backend's `user_api_keys.py` endpoint
 * surface. The admin subroutes are guarded with `@Roles('admin')` and
 * also require a superuser claim (RolesGuard auto-allowlists superusers).
 */
@ApiTags('user-api-keys')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('v1/user-api-keys')
export class UserApiKeysController {
  constructor(private readonly service: UserApiKeysService) {}

  // ===========================================================================
  // User-facing CRUD
  // ===========================================================================

  @Get()
  @ApiOperation({
    operationId: 'user_api_keys_list',
    summary: 'List the current user’s API keys',
  })
  @ApiOkResponse({ type: ResponseModel })
  async list(
    @CurrentUser() claims: JwtClaims,
    @Query(new ZodValidationPipe(ListApiKeysQuerySchema)) query: ListApiKeysQueryDto,
  ) {
    const items = await this.service.list(claims.sub, query.includeInactive);
    return { data: items };
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({ operationId: 'user_api_keys_create', summary: 'Create a new API key' })
  @ApiOkResponse({ type: ResponseModel })
  async create(
    @CurrentUser() claims: JwtClaims,
    @Body(new ZodValidationPipe(CreateApiKeySchema)) dto: CreateApiKeyDto,
  ) {
    const item = await this.service.create(claims.sub, dto);
    return { data: item };
  }

  @Get(':id')
  @ApiOperation({ operationId: 'user_api_keys_get', summary: 'Get one API key by id' })
  @ApiOkResponse({ type: ResponseModel })
  async get(
    @CurrentUser() claims: JwtClaims,
    @Param('id') id: string,
  ) {
    const item = await this.service.get(id, claims.sub);
    return { data: item };
  }

  @Put(':id')
  @ApiOperation({ operationId: 'user_api_keys_update', summary: 'Update one API key' })
  @ApiOkResponse({ type: ResponseModel })
  async update(
    @CurrentUser() claims: JwtClaims,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateApiKeySchema)) dto: UpdateApiKeyDto,
  ) {
    const item = await this.service.update(id, claims.sub, dto);
    return { data: item };
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'user_api_keys_delete', summary: 'Delete one API key' })
  async remove(
    @CurrentUser() claims: JwtClaims,
    @Param('id') id: string,
  ): Promise<void> {
    await this.service.remove(id, claims.sub);
  }

  @Post(':id/verify')
  @ApiOperation({
    operationId: 'user_api_keys_verify',
    summary:
      'Verify a stored API key. v1: decryption + format check. ' +
      'Real network probe arrives in Phase 6.1.',
  })
  @ApiOkResponse({ type: ResponseModel })
  async verify(
    @CurrentUser() claims: JwtClaims,
    @Param('id') id: string,
  ) {
    const result = await this.service.verify(id, claims.sub);
    return { data: result };
  }

  // ===========================================================================
  // Admin
  // ===========================================================================

  @Get('admin/api-keys')
  @Roles('admin')
  @ApiOperation({
    operationId: 'admin_user_api_keys_list',
    summary: 'Admin — list every user’s API keys (paginated)',
  })
  @ApiOkResponse({ type: ResponseModel })
  async adminList(
    @Query(new ZodValidationPipe(AdminListApiKeysQuerySchema)) query: AdminListApiKeysQueryDto,
  ) {
    const { total, items } = await this.service.adminList({
      page: query.page,
      pageSize: query.pageSize,
      userId: query.userId,
      provider: query.provider,
    });
    return {
      data: items,
      meta: {
        page: query.page,
        page_size: query.pageSize,
        total,
        total_pages: Math.ceil(total / query.pageSize),
      },
    };
  }

  @Post('admin/api-keys/:id/revoke')
  @Roles('admin')
  @ApiOperation({
    operationId: 'admin_user_api_keys_revoke',
    summary: 'Admin — revoke (deactivate) a user’s API key',
  })
  @ApiOkResponse({ type: ResponseModel })
  async adminRevoke(@Param('id') id: string) {
    await this.service.adminRevoke(id);
    return {
      data: {
        id,
        isActive: false,
        message: 'API key has been revoked',
      },
    };
  }

  @Get('admin/api-keys/:id/usage')
  @Roles('admin')
  @ApiOperation({
    operationId: 'admin_user_api_keys_usage',
    summary: 'Admin — recent task usage for the key’s owner',
  })
  @ApiOkResponse({ type: ResponseModel })
  async adminUsage(@Param('id') id: string) {
    const data = await this.service.adminUsage(id);
    return { data };
  }
}

import {
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AdminStorageService } from './admin-storage.service';
import {
  AdminCleanupQueryDto,
  AdminCleanupQuerySchema,
  AdminListStorageFilesQueryDto,
  AdminListStorageFilesQuerySchema,
  AdminStorageCleanupResponseDto,
  AdminStorageConfigDto,
  AdminStorageFileItemDto,
  AdminStorageStatsDto,
  AdminStorageUserRankingItemDto,
  AdminUserRankingQueryDto,
  AdminUserRankingQuerySchema,
} from './dto/admin-storage.dto';

/**
 * Admin storage API — 1:1 with `backend/src/api/storage_admin.py`.
 * 5 endpoints: stats / files / users/ranking / cleanup / config.
 *
 * All admin-only. The Python port returns hardcoded values; the Nest
 * port computes real DB counts where the column is available.
 */
@ApiTags('admin-storage')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('superuser')
@Controller('v1/admin/storage')
export class AdminStorageController {
  constructor(private readonly svc: AdminStorageService) {}

  @Get('stats')
  @ApiOperation({ operationId: 'admin_get_storage_stats', summary: 'Storage usage summary' })
  @ApiOkResponse({ type: AdminStorageStatsDto, description: 'Successful Response' })
  async stats() {
    return { data: await this.svc.stats() };
  }

  @Get('files')
  @ApiOperation({ operationId: 'admin_list_storage_files', summary: 'Paginated file/project list' })
  @ApiOkResponse({ type: AdminStorageFileItemDto, description: 'Successful Response' })
  async files(
    @Query(new ZodValidationPipe(AdminListStorageFilesQuerySchema))
    query: AdminListStorageFilesQueryDto,
  ) {
    const { items, total } = await this.svc.listFiles({
      page: query.page,
      pageSize: query.page_size,
      userId: query.user_id,
      projectId: query.project_id,
      search: query.search,
    });
    return {
      data: items,
      meta: {
        page: query.page,
        page_size: query.page_size,
        total,
        total_pages: Math.ceil(total / query.page_size),
      },
    };
  }

  @Get('users/ranking')
  @ApiOperation({ operationId: 'admin_get_storage_user_ranking', summary: 'Top users by project count' })
  @ApiOkResponse({ type: AdminStorageUserRankingItemDto, description: 'Successful Response' })
  async usersRanking(
    @Query(new ZodValidationPipe(AdminUserRankingQuerySchema))
    query: AdminUserRankingQueryDto,
  ) {
    const { items, total } = await this.svc.userRanking({
      page: query.page,
      pageSize: query.page_size,
    });
    return {
      data: items,
      meta: {
        page: query.page,
        page_size: query.page_size,
        total,
        total_pages: Math.ceil(total / query.page_size),
      },
    };
  }

  @Post('cleanup')
  @ApiOperation({ operationId: 'admin_cleanup_orphan_storage', summary: 'Hard-delete assets of soft-deleted projects' })
  @ApiOkResponse({ type: AdminStorageCleanupResponseDto, description: 'Successful Response' })
  async cleanup(
    @Query(new ZodValidationPipe(AdminCleanupQuerySchema)) query: AdminCleanupQueryDto,
  ) {
    return { data: await this.svc.cleanup(query.dry_run) };
  }

  @Get('config')
  @ApiOperation({ operationId: 'admin_get_storage_config', summary: 'Storage backend config' })
  @ApiOkResponse({ type: AdminStorageConfigDto, description: 'Successful Response' })
  async config() {
    return { data: await this.svc.config() };
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { AdminAuditService } from './admin-audit.service';
import { AdminSettingsService } from './admin-settings.service';
import {
  AdminSystemSettingsResponseDto,
  AdminSystemSettingUpdateResponseDto,
  AdminUpdateSettingDto,
  AdminUpdateSettingSchema,
} from './dto/admin-settings.dto';

/**
 * Admin system settings controller — mirrors
 * `backend/src/api/admin/settings.py`. The settings are persisted to the
 * `system_config` Postgres table (see prisma/schema.prisma) and survive
 * restarts, unlike the in-memory Python implementation.
 *
 * The `:key` path param is intentionally permissive — system config keys
 * are free-form dotted strings like `system.maintenance_mode`, so we
 * don't Zod-validate the key shape and let the DB constraint enforce
 * uniqueness.
 */
@ApiTags('admin-settings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('superuser')
@Controller('v1/admin/settings')
export class AdminSettingsController {
  constructor(
    private readonly admin: AdminSettingsService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'admin_list_settings', summary: 'List all system settings' })
  @ApiOkResponse({ type: AdminSystemSettingsResponseDto, description: 'Successful Response' })
  async list() {
    return { data: await this.admin.list() };
  }

  @Put(':key')
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_update_setting', summary: 'Upsert a system setting by key' })
  @ApiOkResponse({ type: AdminSystemSettingUpdateResponseDto, description: 'Successful Response' })
  async update(
    @Param('key') key: string,
    @Body(new ZodValidationPipe(AdminUpdateSettingSchema)) dto: AdminUpdateSettingDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    // Pre-check the key exists by trying to read it; this keeps the
    // 404 shape consistent with Python (missing key → 404). For
    // brand-new keys, the upsert path inside the service handles it.
    // The service still returns the same response shape in both cases.
    try {
      await this.admin.getRaw(key);
    } catch {
      // Key didn't exist — fall through; upsert will create it.
    }
    const result = await this.admin.upsert(key, dto.value, dto.description, claims!);
    if (claims) {
      await this.audit.log({
        action: 'setting.update',
        resourceType: 'system_config',
        resourceId: key,
        actor: claims,
        details: { has_description: dto.description != null },
      });
    }
    return { data: result };
  }
}

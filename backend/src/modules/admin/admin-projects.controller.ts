import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma, PrismaClient } from '@prisma/client';
import { ZodValidationPipe } from 'nestjs-zod';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ResponseModel } from '../../common/dto/response.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { AdminAuditService } from './admin-audit.service';
import { AdminService } from './admin.service';
import {
  AdminProjectDetailDto,
  AdminProjectListItemDto,
  ListProjectsQueryDto,
  ListProjectsQuerySchema,
} from './dto/admin.dto';

@ApiTags('admin-projects')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('superuser')
@Controller('v1/admin/projects')
export class AdminProjectsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admin: AdminService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'admin_list_projects', summary: 'List all projects (no user_id scope)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async list(
    @Query(new ZodValidationPipe(ListProjectsQuerySchema)) query: ListProjectsQueryDto,
  ) {
    const { items, total } = await this.admin.listAllProjects({
      page: query.page,
      pageSize: query.page_size,
      status: query.status,
      type: query.type,
      search: query.search,
    });
    return {
      data: items.map((p) => this.toListItem(p)),
      meta: {
        page: query.page,
        page_size: query.page_size,
        total,
        total_pages: Math.ceil(total / query.page_size),
      },
    };
  }

  @Get(':id')
  @ApiOperation({ operationId: 'admin_get_project', summary: 'Project detail with counts' })
  @ApiOkResponse({ type: AdminProjectDetailDto, description: 'Successful Response' })
  async get(@Param('id') id: string) {
    const { project, assets_count, episodes_count, storyboards_count } =
      await this.admin.getProjectDetail(id);
    return {
      data: {
        ...this.toListItem(project),
        description: project.description,
        resolution: project.resolution,
        ratio: project.ratio,
        style_id: project.style_id,
        assets_count,
        episodes_count,
        storyboards_count,
      },
    };
  }

  @Delete(':id')
  @ApiOperation({ operationId: 'admin_delete_project', summary: 'Hard-delete a project' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async remove(@Param('id') id: string, @CurrentUser() claims: JwtClaims) {
    const existing = await this.prisma.projects.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found',
      });
    }
    await this.prisma.projects.delete({ where: { id } });
    await this.audit.log({
      action: 'project.delete',
      resourceType: 'project',
      resourceId: id,
      actor: claims,
      details: { name: existing.name, owner_id: existing.user_id },
    });
    return { data: { id, deleted: true } };
  }

  private toListItem(p: {
    id: string;
    name: string;
    type: string;
    status: string;
    user_id: string | null;
    users?: { username: string; email: string | null } | null;
    created_at: number;
    updated_at: number;
  }): AdminProjectListItemDto {
    return {
      id: p.id,
      name: p.name,
      type: p.type,
      status: p.status,
      user_id: p.user_id,
      owner_username: p.users?.username ?? null,
      owner_email: p.users?.email ?? null,
      created_at: p.created_at,
      updated_at: p.updated_at,
    };
  }
}

import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import * as bcrypt from 'bcrypt';
import { ZodValidationPipe } from 'nestjs-zod';
import { Prisma, PrismaClient } from '@prisma/client';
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
  AdminUserResponseDto,
  CreateUserDto,
  CreateUserSchema,
  ListUsersQueryDto,
  ListUsersQuerySchema,
  UpdateUserDto,
  UpdateUserSchema,
} from './dto/admin.dto';

@ApiTags('admin-users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('superuser')
@Controller('v1/admin/users')
export class AdminUsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admin: AdminService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'admin_list_users', summary: 'List users (paginated, filterable)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async list(
    @Query(new ZodValidationPipe(ListUsersQuerySchema)) query: ListUsersQueryDto,
  ) {
    const { items, total } = await this.admin.listUsers({
      page: query.page,
      pageSize: query.page_size,
      isActive: query.is_active,
      isSuperuser: query.is_superuser,
      search: query.search,
    });
    return {
      data: items.map((u) => this.toDto(u)),
      meta: {
        page: query.page,
        page_size: query.page_size,
        total,
        total_pages: Math.ceil(total / query.page_size),
      },
    };
  }

  @Get(':id')
  @ApiOperation({ operationId: 'admin_get_user', summary: 'Get user by id' })
  @ApiOkResponse({ type: AdminUserResponseDto, description: 'Successful Response' })
  async get(@Param('id') id: string) {
    const user = await this.admin.getUserById(id);
    return { data: this.toDto(user) };
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_create_user', summary: 'Create a new user (admin)' })
  @ApiOkResponse({ type: AdminUserResponseDto, description: 'Successful Response' })
  async create(
    @Body(new ZodValidationPipe(CreateUserSchema)) dto: CreateUserDto,
    @CurrentUser() claims: JwtClaims,
  ) {
    const existing = await this.prisma.users.findFirst({
      where: {
        OR: [
          { username: dto.username },
          ...(dto.email ? [{ email: dto.email }] : []),
        ],
      },
    });
    if (existing) {
      throw new ConflictException({
        code: '4090',
        message:
          existing.username === dto.username
            ? 'Username already taken'
            : 'Email already registered',
      });
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const now = Date.now() / 1000;
    const user = await this.prisma.users.create({
      data: {
        id: `user-${crypto.randomUUID()}`,
        username: dto.username,
        email: dto.email ?? null,
        password_hash: passwordHash,
        is_active: dto.is_active ?? true,
        is_superuser: dto.is_superuser ?? false,
        roles: (dto.roles ?? []) as Prisma.InputJsonValue,
        permissions: (dto.permissions ?? []) as Prisma.InputJsonValue,
        created_at: now,
        updated_at: now,
      },
    });
    await this.audit.log({
      action: 'user.create',
      resourceType: 'user',
      resourceId: user.id,
      actor: claims,
      details: { username: user.username, is_superuser: user.is_superuser },
    });
    return { data: this.toDto(user) };
  }

  @Put(':id')
  @ApiOperation({ operationId: 'admin_update_user', summary: 'Update user fields' })
  @ApiOkResponse({ type: AdminUserResponseDto, description: 'Successful Response' })
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateUserSchema)) dto: UpdateUserDto,
    @CurrentUser() claims: JwtClaims,
  ) {
    const existing = await this.prisma.users.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'User not found',
      });
    }
    const data: Prisma.usersUpdateInput = { updated_at: Date.now() / 1000 };
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.is_active !== undefined) data.is_active = dto.is_active;
    if (dto.is_superuser !== undefined) data.is_superuser = dto.is_superuser;
    if (dto.roles !== undefined) data.roles = dto.roles as Prisma.InputJsonValue;
    if (dto.permissions !== undefined) {
      data.permissions = dto.permissions as Prisma.InputJsonValue;
    }
    const updated = await this.prisma.users.update({ where: { id }, data });
    await this.audit.log({
      action: 'user.update',
      resourceType: 'user',
      resourceId: id,
      actor: claims,
      details: {
        changed_fields: Object.keys(dto).filter(
          (k) => (dto as Record<string, unknown>)[k] !== undefined,
        ),
      },
    });
    return { data: this.toDto(updated) };
  }

  @Post(':id/toggle-active')
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_toggle_user_active', summary: 'Toggle is_active' })
  @ApiOkResponse({ type: AdminUserResponseDto, description: 'Successful Response' })
  async toggleActive(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims,
  ) {
    if (id === claims.sub) {
      throw new BadRequestException({
        code: '4000',
        message: 'Cannot toggle your own active state',
      });
    }
    const existing = await this.prisma.users.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'User not found',
      });
    }
    const updated = await this.prisma.users.update({
      where: { id },
      data: { is_active: !existing.is_active, updated_at: Date.now() / 1000 },
    });
    await this.audit.log({
      action: 'user.toggle_active',
      resourceType: 'user',
      resourceId: id,
      actor: claims,
      details: { from: existing.is_active, to: updated.is_active },
    });
    return { data: this.toDto(updated) };
  }

  @Delete(':id')
  @ApiOperation({ operationId: 'admin_delete_user', summary: 'Hard-delete a user' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async remove(@Param('id') id: string, @CurrentUser() claims: JwtClaims) {
    if (id === claims.sub) {
      throw new BadRequestException({
        code: '4000',
        message: 'Cannot delete yourself',
      });
    }
    const existing = await this.prisma.users.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'User not found',
      });
    }
    await this.prisma.users.delete({ where: { id } });
    await this.audit.log({
      action: 'user.delete',
      resourceType: 'user',
      resourceId: id,
      actor: claims,
      details: { username: existing.username },
    });
    return { data: { id, deleted: true } };
  }

  private toDto(user: {
    id: string;
    username: string;
    email: string | null;
    is_active: boolean;
    is_superuser: boolean;
    roles: unknown;
    permissions: unknown;
    created_at: number;
    updated_at: number;
    last_login: number | null;
  }): AdminUserResponseDto {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      roles: Array.isArray(user.roles) ? (user.roles as string[]) : [],
      permissions: Array.isArray(user.permissions)
        ? (user.permissions as string[])
        : [],
      created_at: user.created_at,
      updated_at: user.updated_at,
      last_login: user.last_login,
    };
  }
}

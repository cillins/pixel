import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { ProjectsService } from './projects.service';
import { ProjectsRepository } from './projects.repository';
import { ProjectInitService } from './project-init.service';
import {
  CreateProjectDto,
  CreateProjectSchema,
  ListProjectsQueryDto,
  ListProjectsQuerySchema,
  ProjectResponseDto,
  UpdateProjectDto,
  UpdateProjectSchema,
} from './dto/project.dto';
import {
  InitializeProjectDto,
  InitializeProjectSchema,
} from './dto/init-project.dto';

@ApiTags('projects')
@Controller('v1/projects')
export class ProjectsController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly repo: ProjectsRepository,
    private readonly init: ProjectInitService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'create_project', summary: 'Create a new project' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async create(
    @Body(new ZodValidationPipe(CreateProjectSchema)) dto: CreateProjectDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const project = await this.projects.create(dto, claims?.sub ?? null);
    return this.toEnvelope(project);
  }

  @Get()
  @ApiOperation({ operationId: 'list_projects', summary: 'List all projects (paginated)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async list(
    @Query(new ZodValidationPipe(ListProjectsQuerySchema)) query: ListProjectsQueryDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const { items, total, page, page_size } = await this.projects.list(query, claims?.sub ?? null);
    return {
      data: items.map((p) => this.toDto(p)),
      meta: {
        page,
        page_size,
        total,
        total_pages: Math.ceil(total / page_size),
      },
    };
  }

  @Get(':id')
  @ApiOperation({ operationId: 'get_project', summary: 'Get project details' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async get(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const project = await this.projects.getById(id, claims?.sub ?? null);
    return this.toEnvelope(project);
  }

  @Put(':id')
  @ApiOperation({ operationId: 'update_project', summary: 'Update a project' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateProjectSchema)) dto: UpdateProjectDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const updated = await this.projects.update(id, dto, claims?.sub ?? null);
    return this.toEnvelope(updated);
  }

  @Delete(':id')
  @ApiOperation({ operationId: 'delete_project', summary: 'Delete a project' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async delete(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    await this.projects.softDelete(id, claims?.sub ?? null);
    return { data: { id, deleted: true } };
  }

  // === Project initialization endpoints ===

  @Post('initialize-canvas-from-novel')
  @HttpCode(200)
  @ApiOperation({ operationId: 'initialize_canvas_from_novel', summary: 'Initialize canvas project from novel text (background)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async initializeCanvas(
    @Body(new ZodValidationPipe(InitializeProjectSchema)) dto: InitializeProjectDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const project = await this.init.initCanvasFromNovel(
      dto.name, dto.novel_text, dto.style, claims?.sub ?? null,
    );
    return { data: this.toInitDto(project) };
  }

  @Post('initialize-script-from-novel')
  @HttpCode(200)
  @ApiOperation({ operationId: 'initialize_script_from_novel', summary: 'Initialize script project from novel text (background)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async initializeScript(
    @Body(new ZodValidationPipe(InitializeProjectSchema)) dto: InitializeProjectDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const project = await this.init.initScriptFromNovel(
      dto.name, dto.novel_text, dto.model, dto.provider, claims?.sub ?? null,
    );
    return { data: this.toInitDto(project) };
  }

  @Post(':projectId/convert-to-canvas')
  @HttpCode(200)
  @ApiOperation({ operationId: 'convert_project_to_canvas', summary: 'Convert script project to canvas (background)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async convertToCanvas(
    @Param('projectId') projectId: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const project = await this.init.convertToCanvas(projectId, claims?.sub ?? null);
    return { data: this.toInitDto(project) };
  }

  // === mapping helpers ===

  private toEnvelope(project: Awaited<ReturnType<ProjectsRepository['findById']>>) {
    return { data: project ? this.toDto(project) : null };
  }

  private toInitDto(project: {
    id: string;
    name: string;
    description: string | null;
    type: string;
    status: string;
  }): Record<string, unknown> {
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      type: project.type,
      status: project.status,
    };
  }

  private toDto(project: {
    id: string;
    name: string;
    description: string | null;
    type: string;
    status: string;
    resolution: string | null;
    ratio: string | null;
    style_id: string | null;
    style_params: Prisma.JsonValue | null;
    chapters: Prisma.JsonValue | null;
    user_id: string | null;
    created_at: number;
    updated_at: number;
  }): ProjectResponseDto {
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      type: project.type,
      status: project.status,
      resolution: project.resolution,
      ratio: project.ratio,
      style_id: project.style_id,
      style_params: (project.style_params ?? null) as Record<string, unknown> | null,
      chapters: (project.chapters ?? null) as Array<Record<string, unknown>> | null,
      user_id: project.user_id,
      created_at: project.created_at,
      updated_at: project.updated_at,
    };
  }
}

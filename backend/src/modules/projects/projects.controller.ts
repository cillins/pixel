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
    progress?: Prisma.JsonValue | null;
    error?: Prisma.JsonValue | null;
    user_id: string | null;
    created_at: number;
    updated_at: number;
    assets?: Array<Record<string, unknown>>;
    episodes?: Array<Record<string, unknown>>;
    storyboards?: Array<Record<string, unknown>>;
    canvas_metadata?: Array<Record<string, unknown>>;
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
      styleId: project.style_id,
      styleParams: (project.style_params ?? null) as Record<string, unknown> | null,
      chapters: (project.chapters ?? null) as Array<Record<string, unknown>> | null,
      progress: (project.progress ?? null) as Record<string, unknown> | null,
      error: (project.error ?? null) as Record<string, unknown> | null,
      user_id: project.user_id,
      created_at: project.created_at,
      updated_at: project.updated_at,
      assets: (project.assets ?? []).map((asset) => this.toAssetDto(asset)),
      episodes: (project.episodes ?? []).map((episode) => this.toEpisodeDto(episode)),
      storyboards: (project.storyboards ?? []).map((storyboard) => this.toStoryboardDto(storyboard)),
      generalCanvases: (project.canvas_metadata ?? [])
        .filter((canvas) => canvas.canvas_type === 'general')
        .map((canvas) => this.toGeneralCanvasDto(canvas)),
      canvasMetadata: (project.canvas_metadata ?? []).map((canvas) => this.toCanvasMetadataDto(canvas)),
    };
  }

  private toAssetDto(asset: Record<string, unknown>) {
    const extra = (asset.extra_data && typeof asset.extra_data === 'object' ? asset.extra_data : {}) as Record<string, unknown>;
    return {
      id: asset.id,
      type: asset.type,
      name: asset.name,
      desc: asset.desc,
      tags: asset.tags ?? [],
      imageUrl: asset.image_url ?? undefined,
      imageUrls: asset.image_urls ?? undefined,
      videoUrls: asset.video_urls ?? undefined,
      imagePrompt: asset.image_prompt ?? undefined,
      generations: asset.generations ?? [],
      ...this.camelizeKeys(extra),
    };
  }

  private toEpisodeDto(episode: Record<string, unknown>) {
    return {
      id: episode.id,
      title: episode.title,
      order: episode.order_index,
      desc: episode.desc ?? undefined,
      content: episode.content ?? undefined,
      status: episode.status,
    };
  }

  private toStoryboardDto(storyboard: Record<string, unknown>) {
    return {
      id: storyboard.id,
      episodeId: storyboard.episode_id,
      order: storyboard.order_index,
      shot: storyboard.shot,
      desc: storyboard.desc,
      duration: storyboard.duration,
      type: storyboard.type,
      sceneId: storyboard.scene_id ?? undefined,
      characterIds: storyboard.character_ids ?? [],
      propIds: storyboard.prop_ids ?? [],
      assetRefs: this.normalizeAssetRefs(storyboard.asset_refs, {
        sceneId: storyboard.scene_id,
        characterIds: storyboard.character_ids,
        propIds: storyboard.prop_ids,
      }),
      voiceover: storyboard.voiceover ?? undefined,
      audioDesc: storyboard.audio_desc ?? undefined,
      audioUrl: storyboard.audio_url ?? undefined,
      cameraMovement: storyboard.camera_movement ?? undefined,
      cameraAngle: storyboard.camera_angle ?? undefined,
      lens: storyboard.lens ?? undefined,
      focus: storyboard.focus ?? undefined,
      lighting: storyboard.lighting ?? undefined,
      colorStyle: storyboard.color_style ?? undefined,
      transition: storyboard.transition ?? undefined,
      location: storyboard.location ?? undefined,
      time: storyboard.time ?? undefined,
      originalText: storyboard.original_text ?? undefined,
      mergeImagePrompt: storyboard.merge_image_prompt ?? undefined,
      videoPrompt: storyboard.video_prompt ?? undefined,
      imageUrls: storyboard.image_urls ?? [],
      videoUrls: storyboard.video_urls ?? [],
      generations: storyboard.generations ?? [],
    };
  }

  private normalizeAssetRefs(
    value: unknown,
    fallback: { sceneId?: unknown; characterIds?: unknown; propIds?: unknown },
  ) {
    const refs = Array.isArray(value) ? value as Array<Record<string, unknown>> : [];
    if (refs.length > 0) {
      return refs
        .map((ref) => ({
          assetId: ref.assetId ?? ref.asset_id ?? ref.id,
          type: ref.type ?? ref.assetType ?? ref.asset_type ?? 'other',
          role: ref.role ?? 'reference',
          weight: typeof ref.weight === 'number' ? ref.weight : Number(ref.weight ?? 1),
          mediaId: ref.mediaId ?? ref.media_id ?? null,
          mediaUrl: ref.mediaUrl ?? ref.media_url ?? null,
          mediaType: ref.mediaType ?? ref.media_type ?? null,
          mediaIndex: ref.mediaIndex ?? ref.media_index ?? null,
          source: ref.source,
        }))
        .filter((ref) => typeof ref.assetId === 'string' && ref.assetId.length > 0);
    }

    const fallbackRefs: Array<Record<string, unknown>> = [];
    const sceneId = typeof fallback.sceneId === 'string' ? fallback.sceneId : '';
    if (sceneId) fallbackRefs.push({ assetId: sceneId, type: 'scene', role: 'location', weight: 1 });

    const characterIds = Array.isArray(fallback.characterIds) ? fallback.characterIds : [];
    for (const id of characterIds) {
      if (typeof id === 'string' && id) fallbackRefs.push({ assetId: id, type: 'character', role: 'subject', weight: 1 });
    }

    const propIds = Array.isArray(fallback.propIds) ? fallback.propIds : [];
    for (const id of propIds) {
      if (typeof id === 'string' && id) fallbackRefs.push({ assetId: id, type: 'prop', role: 'key_prop', weight: 0.85 });
    }

    return fallbackRefs;
  }

  private toGeneralCanvasDto(canvas: Record<string, unknown>) {
    return {
      id: canvas.id,
      name: canvas.name,
      createdAt: canvas.created_at,
      updatedAt: canvas.updated_at,
    };
  }

  private toCanvasMetadataDto(canvas: Record<string, unknown>) {
    return {
      id: canvas.id,
      projectId: canvas.project_id,
      canvasType: canvas.canvas_type,
      relatedEntityType: canvas.related_entity_type ?? null,
      relatedEntityId: canvas.related_entity_id ?? null,
      name: canvas.name,
      description: canvas.description ?? undefined,
      orderIndex: canvas.order_index,
      isPinned: canvas.is_pinned,
      tags: canvas.tags ?? [],
      nodeCount: canvas.node_count,
      lastAccessedAt: canvas.last_accessed_at ?? undefined,
      accessCount: canvas.access_count,
      createdAt: canvas.created_at,
      updatedAt: canvas.updated_at,
      deletedAt: canvas.deleted_at ?? undefined,
    };
  }

  private camelizeKeys(record: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(record).map(([key, value]) => [
        key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase()),
        value,
      ]),
    );
  }
}

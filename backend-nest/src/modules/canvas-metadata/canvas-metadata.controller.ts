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
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { JwtClaims } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { CanvasMetadataService } from './canvas-metadata.service';
import {
  CanvasMetadataResponseDto,
  CreateCanvasMetadataDto,
  CreateCanvasMetadataSchema,
  ReorderCanvasDto,
  ReorderCanvasSchema,
  UpdateCanvasMetadataDto,
  UpdateCanvasMetadataSchema,
} from './dto/canvas-metadata.dto';

@ApiTags('canvas-metadata')
@Controller('v1')
export class CanvasMetadataController {
  constructor(private readonly service: CanvasMetadataService) {}

  @Get('projects/:projectId/canvases')
  @ApiOperation({ operationId: 'list_project_canvases', summary: 'List canvases for a project' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async listForProject(
    @Param('projectId') projectId: string,
    @Query('canvas_type') canvasType?: string,
    @Query('include_deleted') includeDeleted?: string,
    @CurrentUser() claims?: JwtClaims | null,
  ) {
    const items = await this.service.listForProject({
      projectId,
      canvasType,
      includeDeleted: includeDeleted === 'true',
      userId: claims?.sub ?? null,
    });
    return { data: items.map((c) => this.toDto(c)) };
  }

  @Get('canvases/:canvasId/metadata')
  @ApiOperation({ operationId: 'get_canvas_metadata', summary: 'Get canvas metadata by id' })
  @ApiOkResponse({ type: CanvasMetadataResponseDto, description: 'Successful Response' })
  async getById(@Param('canvasId') canvasId: string) {
    const c = await this.service.getById(canvasId);
    return { data: this.toDto(c) };
  }

  @Get('assets/:assetId/canvas')
  @ApiOperation({ operationId: 'get_asset_canvas', summary: 'Get canvas for an asset' })
  @ApiOkResponse({ type: CanvasMetadataResponseDto, description: 'Successful Response' })
  async getByAsset(@Param('assetId') assetId: string) {
    const c = await this.service.getByRelatedEntity('asset', assetId);
    return { data: this.toDto(c) };
  }

  @Get('storyboards/:storyboardId/canvas')
  @ApiOperation({ operationId: 'get_storyboard_canvas', summary: 'Get canvas for a storyboard' })
  @ApiOkResponse({ type: CanvasMetadataResponseDto, description: 'Successful Response' })
  async getByStoryboard(@Param('storyboardId') storyboardId: string) {
    const c = await this.service.getByRelatedEntity('storyboard', storyboardId);
    return { data: this.toDto(c) };
  }

  @Post('projects/:projectId/canvases')
  @HttpCode(200)
  @ApiOperation({ operationId: 'create_canvas_metadata', summary: 'Create a canvas for a project' })
  @ApiOkResponse({ type: CanvasMetadataResponseDto, description: 'Successful Response' })
  async create(
    @Param('projectId') projectId: string,
    @Body(new ZodValidationPipe(CreateCanvasMetadataSchema))
    dto: CreateCanvasMetadataDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const c = await this.service.create(projectId, dto, claims?.sub ?? null);
    return { data: this.toDto(c) };
  }

  @Put('canvases/:canvasId/metadata')
  @ApiOperation({ operationId: 'update_canvas_metadata', summary: 'Update canvas metadata' })
  @ApiOkResponse({ type: CanvasMetadataResponseDto, description: 'Successful Response' })
  async update(
    @Param('canvasId') canvasId: string,
    @Body(new ZodValidationPipe(UpdateCanvasMetadataSchema))
    dto: UpdateCanvasMetadataDto,
  ) {
    const c = await this.service.update(canvasId, dto);
    return { data: this.toDto(c) };
  }

  @Put('projects/:projectId/canvases/reorder')
  @ApiOperation({ operationId: 'reorder_project_canvases', summary: 'Reorder canvases within a project' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async reorder(
    @Param('projectId') projectId: string,
    @Body(new ZodValidationPipe(ReorderCanvasSchema)) dto: ReorderCanvasDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const r = await this.service.reorder(projectId, dto, claims?.sub ?? null);
    return { data: r };
  }

  @Delete('canvases/:canvasId')
  @ApiOperation({ operationId: 'delete_canvas', summary: 'Delete a canvas (soft)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async remove(@Param('canvasId') canvasId: string) {
    await this.service.remove(canvasId);
    return { data: { id: canvasId, deleted: true } };
  }

  private toDto(c: {
    id: string;
    project_id: string;
    canvas_type: string;
    related_entity_type: string | null;
    related_entity_id: string | null;
    name: string;
    description: string | null;
    order_index: number;
    is_pinned: boolean;
    tags: Prisma.JsonValue;
    node_count: number;
    last_accessed_at: number | null;
    access_count: number;
    created_at: number;
    updated_at: number;
    deleted_at: number | null;
  }): CanvasMetadataResponseDto {
    return {
      id: c.id,
      projectId: c.project_id,
      canvasType: c.canvas_type,
      relatedEntityType: c.related_entity_type,
      relatedEntityId: c.related_entity_id,
      name: c.name,
      description: c.description,
      orderIndex: c.order_index,
      isPinned: c.is_pinned,
      tags: ((c.tags as unknown) ?? []) as string[],
      nodeCount: c.node_count,
      lastAccessedAt: c.last_accessed_at,
      accessCount: c.access_count,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      deletedAt: c.deleted_at,
    };
  }
}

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
import { StoryboardsService } from './storyboards.service';
import {
  CreateStoryboardDto,
  CreateStoryboardSchema,
  StoryboardResponseDto,
  UpdateStoryboardDto,
  UpdateStoryboardSchema,
} from './dto/storyboard.dto';

@ApiTags('projects-storyboards')
@Controller('v1/projects/:projectId/storyboards')
export class StoryboardsController {
  constructor(private readonly storyboards: StoryboardsService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'create_storyboard', summary: 'Create a new storyboard' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async create(
    @Param('projectId') projectId: string,
    @Body(new ZodValidationPipe(CreateStoryboardSchema)) dto: CreateStoryboardDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const sb = await this.storyboards.create(projectId, dto, claims?.sub ?? null);
    return { data: this.toDto(sb) };
  }

  @Get()
  @ApiOperation({ operationId: 'list_storyboards', summary: 'List storyboards (optionally filtered by episode)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async list(
    @Param('projectId') projectId: string,
    @Query('episode_id') episodeId?: string,
    @CurrentUser() claims?: JwtClaims | null,
  ) {
    const userId = claims?.sub ?? null;
    const items = episodeId
      ? await this.storyboards.listForEpisode(projectId, episodeId, userId)
      : await this.storyboards.listForProject(projectId, userId);
    return { data: items.map((s) => this.toDto(s)) };
  }

  @Put(':storyboardId')
  @ApiOperation({ operationId: 'update_storyboard', summary: 'Update a storyboard' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async update(
    @Param('projectId') projectId: string,
    @Param('storyboardId') sbId: string,
    @Body(new ZodValidationPipe(UpdateStoryboardSchema)) dto: UpdateStoryboardDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const sb = await this.storyboards.update(
      projectId,
      sbId,
      dto,
      claims?.sub ?? null,
    );
    return { data: this.toDto(sb) };
  }

  @Delete(':storyboardId')
  @ApiOperation({ operationId: 'delete_storyboard', summary: 'Delete a storyboard' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async remove(
    @Param('projectId') projectId: string,
    @Param('storyboardId') sbId: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    await this.storyboards.remove(projectId, sbId, claims?.sub ?? null);
    return { data: { id: sbId, deleted: true } };
  }

  private toDto(sb: {
    id: string;
    project_id: string;
    episode_id: string;
    order_index: number;
    shot: string;
    desc: string;
    duration: string;
    type: string;
    scene_id: string | null;
    character_ids: Prisma.JsonValue | null;
    prop_ids: Prisma.JsonValue | null;
    asset_refs: Prisma.JsonValue | null;
    voiceover: string | null;
    audio_desc: string | null;
    audio_url: string | null;
    camera_movement: string | null;
    transition: string | null;
    camera_angle: string | null;
    lens: string | null;
    focus: string | null;
    lighting: string | null;
    color_style: string | null;
    location: string | null;
    time: string | null;
    original_text: string | null;
    merge_image_prompt: string | null;
    video_prompt: string | null;
    image_urls: Prisma.JsonValue | null;
    video_urls: Prisma.JsonValue | null;
    generations: Prisma.JsonValue;
  }): StoryboardResponseDto {
    return {
      id: sb.id,
      project_id: sb.project_id,
      episode_id: sb.episode_id,
      order_index: sb.order_index,
      shot: sb.shot,
      desc: sb.desc,
      duration: sb.duration,
      type: sb.type,
      scene_id: sb.scene_id,
      character_ids: (sb.character_ids ?? null) as string[] | null,
      prop_ids: (sb.prop_ids ?? null) as string[] | null,
      asset_refs: (sb.asset_refs ?? null) as Array<Record<string, unknown>> | null,
      voiceover: sb.voiceover,
      audio_desc: sb.audio_desc,
      audio_url: sb.audio_url,
      camera_movement: sb.camera_movement,
      transition: sb.transition,
      camera_angle: sb.camera_angle,
      lens: sb.lens,
      focus: sb.focus,
      lighting: sb.lighting,
      color_style: sb.color_style,
      location: sb.location,
      time: sb.time,
      original_text: sb.original_text,
      merge_image_prompt: sb.merge_image_prompt,
      video_prompt: sb.video_prompt,
      image_urls: (sb.image_urls ?? null) as string[] | null,
      video_urls: (sb.video_urls ?? null) as string[] | null,
      generations: ((sb.generations as unknown) ?? []) as Array<Record<string, unknown>>,
    };
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProjectsRepository } from '../projects/projects.repository';
import { EpisodesRepository } from '../episodes/episodes.repository';
import { StoryboardsRepository } from './storyboards.repository';
import {
  CreateStoryboardDto,
  UpdateStoryboardDto,
} from './dto/storyboard.dto';

@Injectable()
export class StoryboardsService {
  constructor(
    private readonly storyboards: StoryboardsRepository,
    private readonly projects: ProjectsRepository,
    private readonly episodes: EpisodesRepository,
  ) {}

  private async assertProjectAccess(projectId: string, userId?: string | null) {
    const project = await this.projects.findById(projectId, userId);
    if (!project) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found or access denied',
      });
    }
  }

  private async assertEpisodeInProject(episodeId: string, projectId: string) {
    const ep = await this.episodes.findByIdInProject(episodeId, projectId);
    if (!ep) {
      throw new NotFoundException({
        code: '4040',
        message: 'Episode not found',
      });
    }
  }

  async create(
    projectId: string,
    dto: CreateStoryboardDto,
    userId?: string | null,
  ) {
    await this.assertProjectAccess(projectId, userId);
    await this.assertEpisodeInProject(dto.episode_id, projectId);

    const data = this.toCreateData(dto);
    return this.storyboards.create({
      projectId,
      episodeId: dto.episode_id,
      data,
    });
  }

  async listForProject(projectId: string, userId?: string | null) {
    await this.assertProjectAccess(projectId, userId);
    return this.storyboards.listForProject(projectId);
  }

  async listForEpisode(
    projectId: string,
    episodeId: string,
    userId?: string | null,
  ) {
    await this.assertProjectAccess(projectId, userId);
    await this.assertEpisodeInProject(episodeId, projectId);
    return this.storyboards.listForEpisode(episodeId);
  }

  async update(
    projectId: string,
    sbId: string,
    dto: UpdateStoryboardDto,
    userId?: string | null,
  ) {
    await this.assertProjectAccess(projectId, userId);
    const existing = await this.storyboards.findByIdInProject(sbId, projectId);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Storyboard not found',
      });
    }
    const data = this.toUpdateData(dto);
    return this.storyboards.update(sbId, data);
  }

  async remove(
    projectId: string,
    sbId: string,
    userId?: string | null,
  ): Promise<void> {
    await this.assertProjectAccess(projectId, userId);
    const existing = await this.storyboards.findByIdInProject(sbId, projectId);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Storyboard not found',
      });
    }
    await this.storyboards.softDelete(sbId);
  }

  // === mappers ===

  private toCreateData(
    dto: CreateStoryboardDto,
  ): Omit<Prisma.storyboardsUncheckedCreateInput, 'id' | 'project_id' | 'episode_id'> {
    return {
      order_index: dto.order_index,
      shot: dto.shot,
      desc: dto.desc,
      duration: dto.duration,
      type: dto.type ?? 'image',
      scene_id: dto.scene_id ?? null,
      character_ids: (dto.character_ids ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      prop_ids: (dto.prop_ids ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      asset_refs: (dto.asset_refs ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      voiceover: dto.voiceover ?? null,
      audio_desc: dto.audio_desc ?? null,
      audio_url: dto.audio_url ?? null,
      camera_movement: dto.camera_movement ?? null,
      transition: dto.transition ?? null,
      camera_angle: dto.camera_angle ?? null,
      lens: dto.lens ?? null,
      focus: dto.focus ?? null,
      lighting: dto.lighting ?? null,
      color_style: dto.color_style ?? null,
      location: dto.location ?? null,
      time: dto.time ?? null,
      original_text: dto.original_text ?? null,
      merge_image_prompt: dto.merge_image_prompt ?? null,
      video_prompt: dto.video_prompt ?? null,
      image_urls: (dto.image_urls ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      video_urls: (dto.video_urls ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      generations: (dto.generations ?? []) as Prisma.InputJsonValue,
    };
  }

  private toUpdateData(dto: UpdateStoryboardDto): Prisma.storyboardsUpdateInput {
    const data: Prisma.storyboardsUpdateInput = {};
    if (dto.order_index !== undefined) data.order_index = dto.order_index;
    if (dto.shot !== undefined) data.shot = dto.shot;
    if (dto.desc !== undefined) data.desc = dto.desc;
    if (dto.duration !== undefined) data.duration = dto.duration;
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.scene_id !== undefined) data.scene_id = dto.scene_id;
    if (dto.character_ids !== undefined)
      data.character_ids = dto.character_ids as Prisma.InputJsonValue;
    if (dto.prop_ids !== undefined)
      data.prop_ids = dto.prop_ids as Prisma.InputJsonValue;
    if (dto.asset_refs !== undefined)
      data.asset_refs = (dto.asset_refs ?? Prisma.JsonNull) as Prisma.InputJsonValue;
    if (dto.voiceover !== undefined) data.voiceover = dto.voiceover;
    if (dto.audio_desc !== undefined) data.audio_desc = dto.audio_desc;
    if (dto.audio_url !== undefined) data.audio_url = dto.audio_url;
    if (dto.camera_movement !== undefined)
      data.camera_movement = dto.camera_movement;
    if (dto.transition !== undefined) data.transition = dto.transition;
    if (dto.camera_angle !== undefined) data.camera_angle = dto.camera_angle;
    if (dto.lens !== undefined) data.lens = dto.lens;
    if (dto.focus !== undefined) data.focus = dto.focus;
    if (dto.lighting !== undefined) data.lighting = dto.lighting;
    if (dto.color_style !== undefined) data.color_style = dto.color_style;
    if (dto.location !== undefined) data.location = dto.location;
    if (dto.time !== undefined) data.time = dto.time;
    if (dto.original_text !== undefined) data.original_text = dto.original_text;
    if (dto.merge_image_prompt !== undefined)
      data.merge_image_prompt = dto.merge_image_prompt;
    if (dto.video_prompt !== undefined) data.video_prompt = dto.video_prompt;
    if (dto.image_urls !== undefined)
      data.image_urls = dto.image_urls as Prisma.InputJsonValue;
    if (dto.video_urls !== undefined)
      data.video_urls = dto.video_urls as Prisma.InputJsonValue;
    if (dto.generations !== undefined)
      data.generations = dto.generations as Prisma.InputJsonValue;
    return data;
  }
}

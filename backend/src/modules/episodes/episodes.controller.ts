import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { JwtClaims } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { ProjectInitService } from '../projects/project-init.service';
import { EpisodesService } from './episodes.service';
import {
  CreateEpisodeDto,
  CreateEpisodeSchema,
  EpisodeResponseDto,
  UpdateEpisodeDto,
  UpdateEpisodeSchema,
} from './dto/episode.dto';

@ApiTags('projects-episodes')
@Controller('v1/projects/:projectId/episodes')
export class EpisodesController {
  constructor(
    private readonly episodes: EpisodesService,
    private readonly projectInit: ProjectInitService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'create_episode', summary: 'Create a new episode' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async create(
    @Param('projectId') projectId: string,
    @Body(new ZodValidationPipe(CreateEpisodeSchema)) dto: CreateEpisodeDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const ep = await this.episodes.create(projectId, dto, claims?.sub ?? null);
    return { data: this.toDto(ep) };
  }

  @Get()
  @ApiOperation({ operationId: 'list_episodes', summary: 'List episodes for a project' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async list(
    @Param('projectId') projectId: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const items = await this.episodes.list(projectId, claims?.sub ?? null);
    return { data: items.map((e) => this.toDto(e)) };
  }

  @Put(':episodeId')
  @ApiOperation({ operationId: 'update_episode', summary: 'Update an episode' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async update(
    @Param('projectId') projectId: string,
    @Param('episodeId') episodeId: string,
    @Body(new ZodValidationPipe(UpdateEpisodeSchema)) dto: UpdateEpisodeDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const ep = await this.episodes.update(
      projectId,
      episodeId,
      dto,
      claims?.sub ?? null,
    );
    return { data: this.toDto(ep) };
  }

  @Delete(':episodeId')
  @ApiOperation({ operationId: 'delete_episode', summary: 'Delete an episode' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async remove(
    @Param('projectId') projectId: string,
    @Param('episodeId') episodeId: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    await this.episodes.remove(projectId, episodeId, claims?.sub ?? null);
    return { data: { id: episodeId, deleted: true } };
  }

  @Post(':episodeId/analyze')
  @HttpCode(200)
  @ApiOperation({ operationId: 'analyze_episode', summary: 'Analyze a single episode: summary, extraction, storyboard splitting' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async analyze(
    @Param('projectId') projectId: string,
    @Param('episodeId') episodeId: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    await this.projectInit.analyzeEpisodeForConversion(
      projectId,
      episodeId,
      claims?.sub ?? null,
    );
    return { data: { analyzed: true, episode_id: episodeId } };
  }

  private toDto(ep: {
    id: string;
    project_id: string;
    order_index: number;
    title: string;
    desc: string | null;
    content: string | null;
    status: string;
  }): EpisodeResponseDto {
    return {
      id: ep.id,
      project_id: ep.project_id,
      order_index: ep.order_index,
      title: ep.title,
      desc: ep.desc,
      content: ep.content,
      status: ep.status,
    };
  }
}

import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { ResponseModel } from '../../common/dto/response.dto';
import { GenerationsService } from './generations.service';
import {
  AudioGenerationDto,
  AudioGenerationSchema,
  ExportProjectDto,
  ExportProjectSchema,
  ExportProjectResponseDto,
  LegacyAudioGenerationDto,
  LegacyAudioGenerationSchema,
} from './dto/audio.dto';
import { BatchGenerationDto, BatchGenerationResponseDto, BatchGenerationSchema } from './dto/batch.dto';
import {
  ImageGenerationDto,
  ImageGenerationSchema,
  UpscaleImageDto,
  UpscaleImageResponseDto,
  UpscaleImageSchema,
} from './dto/image.dto';
import { MusicGenerationDto, MusicGenerationSchema } from './dto/music.dto';
import { VideoGenerationDto, VideoGenerationSchema } from './dto/video.dto';

/**
 * Thin wrappers around `GenerationsService`. Each endpoint:
 *
 *   1. Validates the request body with a Zod schema.
 *   2. Pulls the JWT user id off the request (caller can be anonymous
 *      for system-generated jobs in the future; right now the user
 *      must be authenticated — see `JwtAuthGuard` wired in `main.ts`).
 *   3. Returns `{ task_id, status }` — the client then polls
 *      `GET /tasks/{id}` until terminal.
 *
 * The "submit" shape comes from `backend/src/api/generations/image.py:25`
 * and friends. The path mapping (URL → Python endpoint) is in the
 * `@Post` decorators — keep them in sync with the Python `__init__.py`.
 */
@ApiTags('generations')
@Controller('v1')
export class GenerationsController {
  constructor(private readonly gen: GenerationsService) {}

  // =========================================================================
  // Image
  // =========================================================================

  @Post('generations/image')
  @ApiOperation({ operationId: 'generation_create_image', summary: 'Submit an image generation job' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async createImage(
    @Body(new ZodValidationPipe(ImageGenerationSchema)) dto: ImageGenerationDto,
    @CurrentUser() user: JwtClaims | null,
  ) {
    return { data: await this.gen.submitImage(dto, user?.sub ?? null) };
  }

  @Post('image/upscale')
  @HttpCode(200)
  @ApiOperation({ operationId: 'generation_upscale_image', summary: 'Upscale an image (synchronous v1 stub)' })
  async upscale(
    @Body(new ZodValidationPipe(UpscaleImageSchema)) dto: UpscaleImageDto,
  ): Promise<{ data: UpscaleImageResponseDto }> {
    return { data: await this.gen.upscale(dto) };
  }

  // =========================================================================
  // Video
  // =========================================================================

  @Post('generations/video')
  @ApiOperation({ operationId: 'generation_create_video', summary: 'Submit a video generation job' })
  async createVideo(
    @Body(new ZodValidationPipe(VideoGenerationSchema)) dto: VideoGenerationDto,
    @CurrentUser() user: JwtClaims | null,
  ) {
    return { data: await this.gen.submitVideo(dto, user?.sub ?? null) };
  }

  // =========================================================================
  // Audio
  // =========================================================================

  @Post('generations/audio')
  @ApiOperation({ operationId: 'generation_create_audio', summary: 'Submit an audio (TTS) job' })
  async createAudio(
    @Body(new ZodValidationPipe(AudioGenerationSchema)) dto: AudioGenerationDto,
    @CurrentUser() user: JwtClaims | null,
  ) {
    return { data: await this.gen.submitAudio(dto, user?.sub ?? null) };
  }

  @Post('audio/generate')
  @ApiOperation({ operationId: 'generation_legacy_audio', summary: 'Legacy TTS — model falls back to system default' })
  async legacyAudio(
    @Body(new ZodValidationPipe(LegacyAudioGenerationSchema)) dto: LegacyAudioGenerationDto,
    @CurrentUser() user: JwtClaims | null,
  ) {
    return { data: await this.gen.submitLegacyAudio(dto, user?.sub ?? null) };
  }

  // =========================================================================
  // Music
  // =========================================================================

  @Post('generations/music')
  @ApiOperation({ operationId: 'generation_create_music', summary: 'Submit a music (or lyrics) job' })
  async createMusic(
    @Body(new ZodValidationPipe(MusicGenerationSchema)) dto: MusicGenerationDto,
    @CurrentUser() user: JwtClaims | null,
  ) {
    return { data: await this.gen.submitMusic(dto, user?.sub ?? null) };
  }

  // =========================================================================
  // Batch
  // =========================================================================

  @Post('generations/batch')
  @HttpCode(200)
  @ApiOperation({ operationId: 'generation_create_batch', summary: 'Fan out up to 20 generation jobs' })
  async createBatch(
    @Body(new ZodValidationPipe(BatchGenerationSchema)) dto: BatchGenerationDto,
    @CurrentUser() user: JwtClaims | null,
  ): Promise<{ data: BatchGenerationResponseDto }> {
    return { data: await this.gen.submitBatch(dto, user?.sub ?? null) };
  }

  // =========================================================================
  // Export (project audio transcode/pack)
  // =========================================================================

  @Post('export/project/:project_id')
  @HttpCode(200)
  @ApiOperation({ operationId: 'generation_export_project', summary: 'Export a project (v1 stub returns asset list)' })
  async exportProject(
    @Param('project_id') projectId: string,
    @Body(new ZodValidationPipe(ExportProjectSchema)) dto: ExportProjectDto,
    @CurrentUser() user: JwtClaims | null,
  ): Promise<{ data: ExportProjectResponseDto }> {
    return { data: await this.gen.exportProject(projectId, dto, user?.sub ?? null) };
  }
}

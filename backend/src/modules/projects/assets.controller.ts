/**
 * Assets controller — 6 endpoints for project asset management.
 * Routes are nested under `/v1/projects/:projectId/assets`.
 */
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
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { AssetsService } from './assets.service';
import {
  BatchCreateAssetSchema,
  CreateAssetDto,
  CreateAssetSchema,
  DeduplicateAssetsDto,
  DeduplicateAssetsSchema,
  ListAssetsQueryDto,
  ListAssetsQuerySchema,
  UpdateAssetDto,
  UpdateAssetSchema,
} from './dto/asset.dto';

@ApiTags('projects')
@Controller('v1/projects/:projectId/assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  @ApiOperation({ operationId: 'list_assets', summary: 'List project assets' })
  @ApiOkResponse({ type: ResponseModel })
  async list(
    @Param('projectId') projectId: string,
    @Query(new ZodValidationPipe(ListAssetsQuerySchema)) query: ListAssetsQueryDto,
  ) {
    return { data: await this.assets.list(projectId, query) };
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'create_asset', summary: 'Create a single asset' })
  @ApiOkResponse({ type: ResponseModel })
  async create(
    @Param('projectId') projectId: string,
    @Body(new ZodValidationPipe(CreateAssetSchema)) dto: CreateAssetDto,
  ) {
    return { data: await this.assets.addAsset(projectId, dto) };
  }

  @Post('batch')
  @HttpCode(200)
  @ApiOperation({ operationId: 'batch_create_assets', summary: 'Create multiple assets' })
  @ApiOkResponse({ type: ResponseModel })
  async batchCreate(
    @Param('projectId') projectId: string,
    @Body(new ZodValidationPipe(BatchCreateAssetSchema)) dtos: CreateAssetDto[],
  ) {
    return { data: await this.assets.batchAddAssets(projectId, dtos) };
  }

  @Put(':assetId')
  @ApiOperation({ operationId: 'update_asset', summary: 'Update an asset' })
  @ApiOkResponse({ type: ResponseModel })
  async update(
    @Param('projectId') projectId: string,
    @Param('assetId') assetId: string,
    @Body(new ZodValidationPipe(UpdateAssetSchema)) dto: UpdateAssetDto,
  ) {
    return { data: await this.assets.updateAsset(projectId, assetId, dto) };
  }

  @Delete(':assetId')
  @ApiOperation({ operationId: 'delete_asset', summary: 'Delete an asset' })
  @ApiOkResponse({ type: ResponseModel })
  async delete(
    @Param('projectId') projectId: string,
    @Param('assetId') assetId: string,
  ) {
    return { data: await this.assets.deleteAsset(projectId, assetId) };
  }

  @Post('deduplicate')
  @HttpCode(200)
  @ApiOperation({ operationId: 'deduplicate_assets', summary: 'LLM-driven asset deduplication' })
  @ApiOkResponse({ type: ResponseModel })
  async deduplicate(
    @Param('projectId') projectId: string,
    @Body(new ZodValidationPipe(DeduplicateAssetsSchema)) dto: DeduplicateAssetsDto,
  ) {
    return { data: await this.assets.deduplicateAssets(projectId, dto) };
  }
}
